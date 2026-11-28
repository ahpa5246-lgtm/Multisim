FROM node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/browsers
WORKDIR /opt/appforge-verifier
COPY package.json package-lock.json runner.mjs suite.mjs ./
RUN sed -i 's|http://deb.debian.org|https://deb.debian.org|g' /etc/apt/sources.list.d/debian.sources \
    && npm ci --omit=dev --ignore-scripts --no-audit --no-fund \
    && ./node_modules/.bin/playwright install --with-deps --only-shell chromium \
    && rm -rf /var/lib/apt/lists/* /root/.npm
USER 1000:1000
ENTRYPOINT ["node", "/opt/appforge-verifier/runner.mjs"]
