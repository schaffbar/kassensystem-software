FROM python:3.13-alpine

WORKDIR /app
COPY shelly_mock.py .

# Docker lets an unprivileged user bind port 80 inside the container
USER nobody
EXPOSE 80

CMD ["python", "-u", "shelly_mock.py"]
