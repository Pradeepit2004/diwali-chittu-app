# ============================================================================
# Diwali Chittu Management Application - Multi-Stage Production Dockerfile
# Builds React (Vite) + Java 17 Spring Boot into one lightweight container
# Tuned for Render Free Tier (512 MB RAM), Railway, or any Docker VPS.
# ============================================================================

# Stage 1: Build React + Tailwind frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Bundle frontend into Spring Boot static/ and package fat JAR
FROM maven:3.9.9-eclipse-temurin-17-alpine AS backend-builder
WORKDIR /backend
COPY backend/pom.xml ./
RUN mvn -B dependency:go-offline || true
COPY backend/src ./src
COPY --from=frontend-builder /frontend/dist ./src/main/resources/static
RUN mvn -B clean package -DskipTests && mv target/diwali-chittu-backend-*.jar /backend/app.jar

# Stage 3: Lightweight Java 17 runtime image
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN apk add --no-cache tzdata && addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=backend-builder /backend/app.jar ./app.jar
USER appuser

ENV SPRING_PROFILES_ACTIVE=prod
ENV TZ=Asia/Kolkata
ENV JAVA_OPTS="-XX:MaxRAMPercentage=70.0 -XX:+UseSerialGC"

EXPOSE 8080
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar /app/app.jar"]
