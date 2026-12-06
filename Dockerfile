# check=skip=SecretsUsedInArgOrEnv
# (The Supabase anon key is public by design: row level security protects the data.)
#
# The Lume web app, built and served as static files. Used by docker-compose.yml.
# Without build args it runs in local mode: no account, data stays in the browser (IndexedDB).

FROM node:24-slim AS build
WORKDIR /app

# Dependencies first, so editing the code does not reinstall them.
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
COPY packages/mcp/package.json packages/mcp/
COPY supabase/package.json supabase/
RUN npm ci

COPY . .

# Both empty: local mode. Both filled: cloud mode against that Supabase project.
ARG VITE_SUPABASE_URL=
ARG VITE_SUPABASE_ANON_KEY=
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
RUN npm run build -w apps/web

FROM nginx:1.29-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
