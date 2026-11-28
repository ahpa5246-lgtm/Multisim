FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-tk xvfb xauth xdotool openbox imagemagick fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
COPY desktop-runner.py /opt/desktop-runner.py
USER 65532:65532
ENV HOME=/tmp
ENTRYPOINT ["python3","-u","/opt/desktop-runner.py"]
