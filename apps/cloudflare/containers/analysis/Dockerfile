# Measures uploaded audio and video: beats, sections, cuts, palette, motion.
# Layers stay small: a push that outlasts the registry login starts over, and
# a new container has to fetch them before it can answer.
FROM python:3.11-slim-bookworm AS packages

WORKDIR /build
COPY requirements.txt ./
RUN pip install --no-cache-dir --target /build/rest -r requirements.txt
# torch refuses to import without torch_shm_manager, so bin/ keeps that file.
RUN mkdir torch science \
  && rm -rf rest/torch/test rest/torch/include \
  && find rest/torch/bin -type f ! -name torch_shm_manager -delete \
  && mv rest/torch rest/torchaudio torch/ \
  && mv rest/llvmlite rest/numba rest/scipy rest/scipy.libs rest/sklearn \
  rest/cv2 rest/opencv_python_headless.libs science/

FROM python:3.11-slim-bookworm

# Mesa's drivers and their compiler come along unused.
RUN apt-get update && apt-get install -y --no-install-recommends \
  ca-certificates \
  ffmpeg \
  && rm -rf /var/lib/apt/lists/* /usr/share/icons /usr/lib/*-linux-gnu/dri \
  /usr/lib/*-linux-gnu/libLLVM-15.so.1 /usr/lib/*-linux-gnu/libz3.so.4

COPY --from=packages /build/torch /usr/local/lib/python3.11/site-packages/
COPY --from=packages /build/science /usr/local/lib/python3.11/site-packages/
COPY --from=packages /build/rest /usr/local/lib/python3.11/site-packages/

WORKDIR /app

# Weights ship in the image: the running container has no internet access.
ADD https://cloud.cp.jku.at/public.php/dav/files/7ik4RrBKTS273gp/small0.ckpt /app/weights/small0.ckpt
COPY *.py ./
RUN python -c "import audio; audio.warm_up()"

ENV PORT=8080
ENV PYTHONUNBUFFERED=1
EXPOSE 8080

CMD ["python", "server.py"]
