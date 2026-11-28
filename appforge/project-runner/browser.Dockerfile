FROM mcr.microsoft.com/playwright:v1.51.1-noble
WORKDIR /opt/runner
RUN npm install --ignore-scripts --no-audit --no-fund playwright@1.51.1
COPY browser-runner.mjs /opt/runner/browser-runner.mjs
USER 65532:65532
ENV HOME=/tmp
ENTRYPOINT ["node","/opt/runner/browser-runner.mjs"]
