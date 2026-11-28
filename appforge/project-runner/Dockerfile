FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends octave octave-control octave-signal gnuplot-nox fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
USER 65532:65532
ENV HOME=/tmp QT_QPA_PLATFORM=offscreen GNUTERM=pngcairo
WORKDIR /work
ENTRYPOINT ["/usr/bin/octave-cli","--no-init-file","--no-site-file","--quiet"]
