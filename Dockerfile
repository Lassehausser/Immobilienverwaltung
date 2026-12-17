# Die Anwendung als dauerhafter Server auf Fly in Frankfurt (ADR 0439).
#
# Gebaut wird von `.github/workflows/online.yml`, nie von Hand, und erst
# nachdem die Migrationen in der Datenbank der Tester stehen (ADR 0439,
# Punkt 2). Ein Bau, ein Abbild: Bau und Lauf in einer Stufe, weil der Server
# zur Laufzeit Dateien aus dem Baum liest (Frageboegen, Schriften des PDF) und
# `next.config.ts` beim Start geladen wird. Ein zweites, schlankeres Abbild
# muesste jede dieser Dateien kennen; eine vergessene faellt erst im Betrieb
# auf.

FROM node:22-bookworm-slim

WORKDIR /app

# Erst die Pakete, dann der Baum: aendert sich nur Code, bleibt diese Schicht
# im Zwischenspeicher von Fly liegen.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Was der Browser kennen muss, steht nach dem Bau im ausgelieferten Code
# (NEXT_PUBLIC_*). Die Adresse und der oeffentliche Schluessel der Datenbank
# der Tester sind keine Geheimnisse; sie stehen in jeder Seite.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG CODESTAND
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_API_MODUS=http \
    BETRIEB=ja \
    CODESTAND=$CODESTAND \
    NEXT_TELEMETRY_DISABLED=1

# Bricht ab, wenn die Betriebsart nicht "http" ist oder die Adresse der
# Datenbank fehlt (next.config.ts, ADR 0453).
RUN npm run build

# Die Uhr des Servers geht wie die der Vermieter. Am Rechner war das immer
# so; im Abbild stuende sonst UTC, und ein Tag wechselte um ein oder zwei Uhr.
ENV NODE_ENV=production \
    TZ=Europe/Berlin \
    PORT=3000

USER node
EXPOSE 3000
CMD ["node_modules/.bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]
