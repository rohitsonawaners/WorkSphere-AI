const { z } = require('zod');
const aiConfig = require('../config/ai');

const chatOutputSchema = z.object({
  reply: z.string().min(1),
  sources: z.array(z.string()).default([]),
});

const resumeOutputSchema = z.object({
  extractedSkills: z.array(z.string()).default([]),
  matchedSkills: z.array(z.string()).default([]),
  missingSkills: z.array(z.string()).default([]),
  evidence: z.array(z.string()).default([]),
  rationale: z.string().min(1),
});

const reportSummaryOutputSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  highlights: z.array(z.string()).default([]),
});

const feedbackDraftOutputSchema = z.object({
  draftFeedback: z.string().min(1),
  strengthPoints: z.array(z.string()).default([]),
  growthAreas: z.array(z.string()).default([]),
});

function resolveProvider() {
  if (!aiConfig.apiKey || process.env.NODE_ENV === 'test') return null;
  if (aiConfig.provider && aiConfig.provider !== 'auto') return aiConfig.provider;
  return aiConfig.apiKey.startsWith('AIza') || aiConfig.apiKey.startsWith('AQ.') ? 'gemini' : 'openai';
}

function parseJsonResponse(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();
  return JSON.parse(cleaned);
}

async function callGemini({ systemPrompt, userPrompt }) {
  const model = aiConfig.model || 'gemini-3.5-flash-lite';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': aiConfig.apiKey,
    },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        maxOutputTokens: aiConfig.maxTokens,
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini error ${res.status}: ${errText.slice(0, 180)}`);
  }
  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('');
  return parseJsonResponse(text);
}

async function callOpenAI({ systemPrompt, userPrompt }) {
  const baseUrl = (aiConfig.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = aiConfig.model || 'gpt-4o-mini';

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${aiConfig.apiKey}`,
    },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      model,
      max_tokens: aiConfig.maxTokens,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenAI error ${res.status}: ${errText.slice(0, 180)}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return parseJsonResponse(text);
}

async function callProviderJson({ systemPrompt, userPrompt, schema }) {
  const provider = resolveProvider();
  if (!provider) return null;

  try {
    const raw =
      provider === 'gemini'
        ? await callGemini({ systemPrompt, userPrompt })
        : await callOpenAI({ systemPrompt, userPrompt });
    const parsed = schema.safeParse(raw);
    if (!parsed.success && process.env.NODE_ENV !== 'test') {
      console.warn('[aiService] Schema validation failed:', parsed.error.message);
    }
    return parsed.success ? { data: parsed.data, mode: 'live' } : null;
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[aiService] Live AI fallback triggered:', err.message);
    }
    return null;
  }
}

function formatRupees(paise = 0) {
  return `INR ${Math.round(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
}

function buildFallbackChat({ user, context, message }) {
  const q = message.toLowerCase();
  const sources = [];

  if (/\b(other|colleague|everyone|all employee|someone else|manager salary)\b/.test(q)) {
    return {
      reply:
        'I can only retrieve your own authorized HR records (your leave balance, attendance, tasks, and payslip availability). Please contact HR for organization-wide queries.',
      sources: ['Access boundary'],
    };
  }

  const parts = [];

  if (/\b(leave|casual|sick|earned|holiday|balance|pto)\b/.test(q)) {
    sources.push('Leave balances');
    const b = context.leaveBalances || {};
    if (Object.keys(b).length === 0) {
      parts.push(
        'No employee profile is linked to this account yet, so personal leave balances are not assigned.'
      );
    } else {
      parts.push(
        `Your leave balances (${context.year}): Casual ${b.casual?.remaining ?? 0}/${b.casual?.total ?? 12} remaining, Sick ${b.sick?.remaining ?? 0}/${b.sick?.total ?? 8} remaining, Earned ${b.earned?.remaining ?? 0}/${b.earned?.total ?? 15} remaining (${b.unpaid?.used ?? 0} unpaid used).`
      );
    }
  }

  if (/\b(attendance|check[- ]?in|check[- ]?out|present|hours|late|shift)\b/.test(q)) {
    sources.push('Attendance records');
    if (context.todayAttendance) {
      const a = context.todayAttendance;
      parts.push(
        `Today (${a.date}): status is ${a.status.replace('_', ' ')}, work logged ${a.workMinutes || 0} min${
          a.checkOut ? ' (checked out)' : ' (check-out pending)'
        }.`
      );
    } else {
      parts.push('Today: no check-in has been recorded yet.');
    }
    if (context.attendanceCounts) {
      const c = context.attendanceCounts;
      parts.push(
        `Recent history: ${c.total} record(s) logged (${c.present} present, ${c.late} late, ${c.halfDay} half day).`
      );
    }
  }

  if (/\b(payslip|salary|payroll|pay|ctc)\b/.test(q)) {
    sources.push('Payroll records');
    if (context.latestPayroll) {
      const p = context.latestPayroll;
      parts.push(
        `Your latest payslip is for ${p.period} (${p.status}), with net pay ${formatRupees(
          p.netSalary
        )}. You can download the PDF from the Payroll page.`
      );
    } else {
      parts.push('No processed payslips are available for your account yet.');
    }
  }

  if (/\b(task|deadline|todo|work|assigned)\b/.test(q)) {
    sources.push('Assigned tasks');
    const tasks = context.openTasks || [];
    if (tasks.length === 0) {
      parts.push('You currently have no open tasks assigned.');
    } else {
      const list = tasks
        .slice(0, 3)
        .map((t) => `"${t.title}" (${t.status.replace('_', ' ')}, due ${String(t.deadline).slice(0, 10)})`)
        .join('; ');
      parts.push(`You have ${tasks.length} open task(s): ${list}.`);
    }
  }

  if (parts.length === 0) {
    sources.push('Employee profile');
    const profileLine = context.employee
      ? `${context.employee.name} (${context.employee.employeeCode}, ${context.employee.designation} in ${context.employee.departmentName || 'General'}).`
      : `${user.name} (${user.role}).`;
    parts.push(
      `Signed in as ${profileLine} Ask me about your leave balance, attendance status, latest payslip availability, or assigned tasks.`
    );
  }

  return { reply: parts.join(' '), sources };
}

async function answerHrQuestion({ user, context, message }) {
  const systemPrompt =
    'You are the WorkSphere AI HR Assistant. Answer ONLY using the JSON context provided for the signed-in user. Never invent data or discuss other employees. Return JSON: {"reply": string, "sources": string[]}. Keep replies concise and helpful.';
  const userPrompt = JSON.stringify({ message, context });

  const live = await callProviderJson({
    systemPrompt,
    userPrompt,
    schema: chatOutputSchema,
  });

  const payload = live ? live.data : buildFallbackChat({ user, context, message });
  return {
    ...payload,
    disclaimer: 'Informational response based strictly on your authorized WorkSphere records.',
    mode: live ? 'live' : 'grounded_assistant',
  };
}

const KNOWN_SKILLS = [
  'javascript',
  'typescript',
  'react',
  'node.js',
  'nodejs',
  'express',
  'mongodb',
  'mongoose',
  'python',
  'java',
  'sql',
  'postgresql',
  'tailwind',
  'css',
  'html',
  'docker',
  'aws',
  'git',
  'rest',
  'graphql',
  'excel',
  'tally',
  'payroll',
  'recruitment',
  'hr',
  'communication',
];

function buildFallbackResumeAnalysis({ job, candidateName, resumeText, coverNote }) {
  const combined = `${resumeText || ''} ${coverNote || ''}`.trim();
  const lower = combined.toLowerCase();
  const required = (job.requiredSkills || []).map((s) => s.trim()).filter(Boolean);

  const matchedSkills = [];
  const missingSkills = [];

  for (const skill of required) {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (lower && new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
      matchedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const extractedSet = new Set(matchedSkills);
  for (const kw of KNOWN_SKILLS) {
    if (lower && lower.includes(kw)) {
      extractedSet.add(kw.toUpperCase() === 'SQL' || kw.toUpperCase() === 'CSS' || kw.toUpperCase() === 'HTML' || kw.toUpperCase() === 'AWS' || kw.toUpperCase() === 'HR' ? kw.toUpperCase() : kw.charAt(0).toUpperCase() + kw.slice(1));
    }
  }

  const extractedSkills = Array.from(extractedSet);
  const evidence = [];

  if (matchedSkills.length > 0) {
    evidence.push(`Matched required skills found in candidate text: ${matchedSkills.join(', ')}.`);
  }
  if (missingSkills.length > 0) {
    evidence.push(`Required skills not explicitly detected in provided text: ${missingSkills.join(', ')}.`);
  }
  if (!combined) {
    evidence.push('No plain text was extracted from the uploaded resume; paste key resume text for deeper skill matching.');
  }

  const rationale =
    required.length > 0
      ? `${candidateName} matches ${matchedSkills.length} of ${required.length} listed skill(s) for "${job.title}". Review the uploaded resume directly before deciding the next hiring stage.`
      : `Extracted ${extractedSkills.length} skill keyword(s) for ${candidateName} against "${job.title}". HR review is required to assess full fit.`;

  return {
    extractedSkills,
    matchedSkills,
    missingSkills,
    evidence,
    rationale,
  };
}

async function analyzeResume({ job, candidateName, resumeText, coverNote }) {
  const systemPrompt =
    'You are an HR resume screening assistant. Compare the candidate text with the job requirements. Provide objective evidence and matching rationale ONLY. Never decide rejection or hiring. Return JSON: {"extractedSkills": string[], "matchedSkills": string[], "missingSkills": string[], "evidence": string[], "rationale": string}.';
  const userPrompt = JSON.stringify({
    job: {
      title: job.title,
      description: job.description,
      requiredSkills: job.requiredSkills || [],
    },
    candidateName,
    coverNote,
    resumeText: (resumeText || '').slice(0, 8000),
  });

  const live = await callProviderJson({
    systemPrompt,
    userPrompt,
    schema: resumeOutputSchema,
  });

  const payload = live
    ? live.data
    : buildFallbackResumeAnalysis({ job, candidateName, resumeText, coverNote });

  return {
    ...payload,
    advisoryOnly: true,
    advisoryNote: 'Advisory analysis only. HR staff make all shortlisting and hiring decisions.',
    mode: live ? 'live' : 'grounded_assistant',
  };
}

function buildFallbackReportSummary({ analytics, focus }) {
  const att = analytics.attendanceSummary || [];
  const totalAtt = att.reduce((s, a) => s + (a.count || 0), 0);
  const presentAtt = att.find((a) => a.status === 'present')?.count || 0;
  const lateAtt = att.find((a) => a.status === 'late')?.count || 0;

  const leaveApproved = (analytics.leaveByType || []).reduce((s, l) => s + (l.approved || 0), 0);
  const leavePending = (analytics.leaveByType || []).reduce((s, l) => s + (l.pending || 0), 0);
  const tasks = analytics.taskSummary || {};
  const perf = analytics.performanceSummary || {};

  const highlights = [
    `Attendance: ${totalAtt} logged record(s) (${presentAtt} present, ${lateAtt} late).`,
    `Leaves: ${leaveApproved} approved and ${leavePending} pending request(s).`,
    `Tasks: ${tasks.completed || 0} completed, ${tasks.in_progress || 0} in progress, ${tasks.todo || 0} to do.`,
  ];

  if (analytics.payrollTrend?.length) {
    const latest = analytics.payrollTrend[analytics.payrollTrend.length - 1];
    highlights.push(
      `Latest payroll (${latest.period}): INR ${Number(latest.netRupees || 0).toLocaleString('en-IN')} net across ${latest.count} employee(s).`
    );
  }

  if (perf.averageRating) {
    highlights.push(`Performance: ${perf.completedReviews} completed review(s), avg rating ${perf.averageRating}/5.`);
  }

  const summary = `WorkSphere ${focus} summary: Across current records, ${presentAtt} of ${totalAtt} attendance entries are marked present, ${leavePending} leave request(s) await manager action, and ${tasks.completed || 0} task(s) are completed.`;

  return {
    title: `WorkSphere ${focus.charAt(0).toUpperCase() + focus.slice(1)} Summary`,
    summary,
    highlights,
  };
}

async function summarizeReport({ analytics, focus }) {
  const systemPrompt =
    'You summarize aggregate HR metrics into concise plain-language narratives for authorized managers. Never invent numbers not present in the JSON input. Return JSON: {"title": string, "summary": string, "highlights": string[]}.';
  const userPrompt = JSON.stringify({ focus, analytics });

  const live = await callProviderJson({
    systemPrompt,
    userPrompt,
    schema: reportSummaryOutputSchema,
  });

  const payload = live ? live.data : buildFallbackReportSummary({ analytics, focus });
  return {
    ...payload,
    disclaimer: 'Draft narrative generated from aggregate metrics. Review before exporting or sharing.',
    mode: live ? 'live' : 'grounded_assistant',
  };
}

function buildFallbackFeedbackDraft({ employeeName, reviewPeriod, goals, selfSummary, tasks, tone }) {
  const completedGoals = goals.filter((g) => g.status === 'completed');
  const activeGoals = goals.filter((g) => g.status !== 'completed');
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const openTasks = tasks.filter((t) => t.status !== 'completed');

  const strengthPoints = [];
  if (completedGoals.length > 0) {
    strengthPoints.push(`Completed goal(s): ${completedGoals.map((g) => g.title).join(', ')}.`);
  }
  if (completedTasks.length > 0) {
    strengthPoints.push(`Delivered ${completedTasks.length} assigned task(s) including "${completedTasks[0].title}".`);
  }
  if (selfSummary) {
    strengthPoints.push('Submitted self-appraisal notes for the review period.');
  }
  if (strengthPoints.length === 0) {
    strengthPoints.push(`Participated in the ${reviewPeriod} goal cycle.`);
  }

  const growthAreas = [];
  if (activeGoals.length > 0) {
    growthAreas.push(`Complete remaining goal(s): ${activeGoals.map((g) => g.title).join(', ')}.`);
  }
  if (openTasks.length > 0) {
    growthAreas.push(`Follow through on ${openTasks.length} open task(s) before upcoming deadlines.`);
  }
  if (growthAreas.length === 0) {
    growthAreas.push('Continue aligning upcoming sprint priorities with team objectives.');
  }

  const opening =
    tone === 'appreciative'
      ? `Thank you for your steady contributions during ${reviewPeriod}, ${employeeName}.`
      : tone === 'constructive'
        ? `Here is structured review feedback for ${employeeName} covering ${reviewPeriod}.`
        : `Performance summary for ${employeeName} (${reviewPeriod}):`;

  const draftFeedback = [
    opening,
    `Goals: ${completedGoals.length} of ${goals.length} documented goal(s) marked completed.`,
    tasks.length > 0
      ? `Tasks: ${completedTasks.length} of ${tasks.length} tracked task(s) completed.`
      : 'No tracked tasks were linked in this period.',
    growthAreas[0] ? `Next focus: ${growthAreas[0]}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return { draftFeedback, strengthPoints, growthAreas };
}

async function draftPerformanceFeedback({ employeeName, reviewPeriod, goals, selfSummary, tasks, tone }) {
  const systemPrompt =
    'You assist managers by drafting structured performance review feedback strictly from documented goals, selfSummary, and tasks. NEVER invent facts, metrics, or events. Return JSON: {"draftFeedback": string, "strengthPoints": string[], "growthAreas": string[]}.';
  const userPrompt = JSON.stringify({
    employeeName,
    reviewPeriod,
    tone,
    goals: goals.map((g) => ({ title: g.title, status: g.status })),
    selfSummary,
    tasks: tasks.map((t) => ({ title: t.title, status: t.status, progress: t.progress })),
  });

  const live = await callProviderJson({
    systemPrompt,
    userPrompt,
    schema: feedbackDraftOutputSchema,
  });

  const payload = live
    ? live.data
    : buildFallbackFeedbackDraft({ employeeName, reviewPeriod, goals, selfSummary, tasks, tone });

  return {
    ...payload,
    groundedFacts: {
      goalCount: goals.length,
      completedGoals: goals.filter((g) => g.status === 'completed').length,
      taskCount: tasks.length,
      completedTasks: tasks.filter((t) => t.status === 'completed').length,
    },
    disclaimer: 'Draft feedback only. Manager review and confirmation required before saving.',
    mode: live ? 'live' : 'grounded_assistant',
  };
}

module.exports = {
  answerHrQuestion,
  analyzeResume,
  summarizeReport,
  draftPerformanceFeedback,
};
