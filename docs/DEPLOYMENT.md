# WorkSphere AI – Deployment Guide (Atlas + Render + Vercel/Netlify)

## 1. MongoDB Atlas Setup
1. Create a free `M0` cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Under **Database Access**, create a database user with `readWrite` permission on the `worksphere` database.
3. Under **Network Access**, add your backend host IPs (or `0.0.0.0/0` for Render/Railway free-tier dynamic outbound IPs).
4. Copy the SRV connection string (`mongodb+srv://<user>:<password>@cluster0.../worksphere?retryWrites=true&w=majority`).

## 2. Backend Deployment (Render / Railway)
A Render blueprint is included in [render.yaml](../render.yaml).

- **Root Directory**: `server`
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Health Check Path**: `/api/health`

### Required Backend Environment Variables
| Variable | Description | Example |
|---|---|---|
| `NODE_ENV` | Runtime environment | `production` |
| `PORT` | HTTP port | `5000` |
| `MONGO_URI` | MongoDB Atlas SRV URI | `mongodb+srv://...` |
| `JWT_SECRET` | Strong random signing secret | (auto-generated on Render) |
| `JWT_EXPIRES_IN` | Token expiry | `1d` |
| `CLIENT_URL` | Allowed frontend origin(s), comma-separated | `https://worksphere.vercel.app` |
| `AI_API_KEY` | Optional Gemini (`AIza...` / `AQ...`) or OpenAI/Groq key | (keep private on server) |
| `AI_PROVIDER` | `auto`, `gemini`, or `openai` | `auto` |
| `AI_MODEL` | Model identifier | `gemini-3.5-flash-lite` |
| `CLOUDINARY_*` | Recommended in cloud hosting (ephemeral local disk) | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| `SMTP_*` | Optional email notifications & reset links | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` |

Seed initial accounts once after deployment using the Render Shell:
```bash
npm run seed
```

## 3. Frontend Deployment (Vercel or Netlify)
SPA routing fallback configs are already included:
- **Vercel**: [client/vercel.json](../client/vercel.json)
- **Netlify**: [client/public/_redirects](../client/public/_redirects)

### Build Settings
- **Root Directory**: `client`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

### Required Frontend Environment Variable
| Variable | Description | Example |
|---|---|---|
| `VITE_API_URL` | Deployed backend origin (without trailing `/api`) | `https://worksphere-ai-api.onrender.com` |

After setting `VITE_API_URL`, add the deployed frontend URL to `CLIENT_URL` on Render/Railway and redeploy.
