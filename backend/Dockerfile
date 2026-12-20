# Stage 1: Build the Spring Boot JAR with JDK 21
FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /app

# Copy Maven wrapper and pom.xml first so Docker caches dependencies
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B dependency:go-offline

# Copy source and build executable JAR (tests run locally / in CI)
COPY src src
RUN ./mvnw -B clean package -DskipTests

# Stage 2: Minimal runtime image with JRE 21 only
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# Run as a non-root user for container security
RUN addgroup -S app && adduser -S app -G app
USER app

COPY --from=builder /app/target/*.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
