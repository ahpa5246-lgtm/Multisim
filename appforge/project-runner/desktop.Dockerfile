FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-tk xvfb xauth xdotool openbox imagemagick fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
COPY desktop-runner.py /opt/desktop-runner.py
USER 65532:65532
ENV HOME=/tmp
ENTRYPOINT ["xvfb-run","-a","-s","-screen 0 1280x800x24 -nolisten tcp","python3","/opt/desktop-runner.py"]
