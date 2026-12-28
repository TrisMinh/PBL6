FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Directory.Build.props Directory.Packages.props BusTicketPlatform.sln ./
COPY src ./src
COPY docs ./docs
ARG PROJECT
RUN dotnet restore "$PROJECT"
RUN dotnet publish "$PROJECT" -c Release -o /out --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
RUN install -d -m 0700 -o "$APP_UID" /var/lib/pbl6/retention
COPY --from=build /out .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
RUN install -d -m 0700 -o "$APP_UID" /var/lib/blue-refund-keys
USER $APP_UID
ENTRYPOINT ["dotnet"]
