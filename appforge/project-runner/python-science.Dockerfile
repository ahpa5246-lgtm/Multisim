FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libegl1 libglib2.0-0 libxkbcommon0 libdbus-1-3 && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir numpy==2.2.6 scipy==1.15.3 matplotlib==3.10.3 sympy==1.14.0 PySide6==6.9.1 vtk==9.4.2 ply==3.11 pandas==2.2.3
COPY python-diagnostic.py /opt/python-diagnostic.py
USER 65532:65532
ENV HOME=/tmp QT_QPA_PLATFORM=offscreen MPLBACKEND=Agg PYTHONDONTWRITEBYTECODE=1
ENTRYPOINT ["python3","-E","-s","-B","/opt/python-diagnostic.py"]
