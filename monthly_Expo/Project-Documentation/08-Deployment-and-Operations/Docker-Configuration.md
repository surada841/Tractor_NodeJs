# Docker Configuration

## 1. Local Development `compose.yaml` (PostgreSQL 17)
```yaml
services:
  postgres:
    image: postgres:17-alpine
    container_name: tractor-postgres-dev
    environment:
      POSTGRES_DB: tractor_dev
      POSTGRES_USER: tractor_app
      POSTGRES_PASSWORD: dev_only_password
      TZ: UTC
    ports:
      - "5432:5432"
    volumes:
      - tractor_pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U tractor_app -d tractor_dev"]
      interval: 5s
      timeout: 5s
      retries: 10
volumes:
  tractor_pgdata:
```

## 2. Backend Production `Dockerfile` (Java 25 Multi-Stage)
```dockerfile
FROM eclipse-temurin:25-jdk-alpine AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN ./mvnw dependency:go-offline
COPY src src
RUN ./mvnw clean package -DskipTests

FROM eclipse-temurin:25-jre-alpine
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-XX:+UseZGC", "-jar", "/app/app.jar"]
```
