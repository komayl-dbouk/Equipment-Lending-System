# syntax=docker/dockerfile:1.7
FROM node:26.13.0-bookworm-slim AS frontend-build
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM maven:3.9.11-eclipse-temurin-17 AS application-build
WORKDIR /workspace
COPY .mvn/ .mvn/
COPY pom.xml ./
COPY src/ src/
COPY --from=frontend-build /frontend/dist/ src/main/resources/static/
RUN --mount=type=cache,target=/root/.m2 \
    mvn --batch-mode --no-transfer-progress -Dmaven.test.skip=true package

FROM eclipse-temurin:17-jre-jammy

RUN groupadd --system spring && useradd --system --gid spring --create-home spring
WORKDIR /app
COPY --from=application-build /workspace/target/equipment-lending-system-0.0.1-SNAPSHOT.jar app.jar
USER spring:spring

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
