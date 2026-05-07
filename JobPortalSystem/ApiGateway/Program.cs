using System.Security.Cryptography;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Ocelot.DependencyInjection;
using Ocelot.Middleware;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

builder.Configuration.AddJsonFile("ocelot.json", optional: false, reloadOnChange: true);

builder.Host.UseSerilog((ctx, cfg) =>
{
    cfg.ReadFrom.Configuration(ctx.Configuration)
       .Enrich.FromLogContext()
       .WriteTo.Console(new Serilog.Formatting.Compact.CompactJsonFormatter())
       .WriteTo.File(new Serilog.Formatting.Compact.CompactJsonFormatter(),
           path: "logs/gateway-.log", rollingInterval: RollingInterval.Day);
});

var publicKeyPath = Path.Combine("..", "IdentityService", "keys", "public.pem");
var publicKeyUrl  = builder.Configuration["IdentityService:PublicKeyUrl"] ?? "http://localhost:5001/auth/public-key";

// Load RSA key from disk (most reliable — IdentityService writes it on first run)
RsaSecurityKey? LoadKeyFromDisk()
{
    if (!File.Exists(publicKeyPath)) return null;
    try
    {
        var rsa = RSA.Create();
        rsa.ImportFromPem(File.ReadAllText(publicKeyPath));
        return new RsaSecurityKey(rsa);
    }
    catch { return null; }
}

// Fallback: fetch from HTTP
async Task<RsaSecurityKey?> LoadKeyFromHttp()
{
    try
    {
        using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
        var resp = await http.GetFromJsonAsync<PublicKeyResponse>(publicKeyUrl);
        if (resp?.PublicKey == null) return null;
        var rsa = RSA.Create();
        rsa.ImportFromPem(resp.PublicKey);
        return new RsaSecurityKey(rsa);
    }
    catch { return null; }
}

var rsaPublicKey = LoadKeyFromDisk() ?? await LoadKeyFromHttp();
if (rsaPublicKey != null)
    Log.Information("RSA public key loaded successfully");
else
    Log.Warning("RSA public key not available — JWT validation will fail");

// JWT — use IssuerSigningKeyResolver so the key is re-read on every request
// This means if IdentityService regenerates keys, the gateway picks them up automatically
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer("Bearer", options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer   = true,
            ValidIssuer      = builder.Configuration["Jwt:Issuer"] ?? "JobPortal",
            ValidateAudience = true,
            ValidAudience    = builder.Configuration["Jwt:Audience"] ?? "JobPortalClients",
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            // Re-read key from disk on every validation — survives IdentityService restarts
            IssuerSigningKeyResolver = (_, _, _, _) =>
            {
                var key = LoadKeyFromDisk();
                return key != null ? new[] { key } : Array.Empty<RsaSecurityKey>();
            },
            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });

builder.Services.AddAuthorization();

var allowedOrigins = builder.Configuration
    .GetSection("AllowedOrigins")
    .Get<string[]>()
    ?? new[] { "http://localhost:4200" };

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
        policy.WithOrigins(allowedOrigins)
              .SetIsOriginAllowedToAllowWildcardSubdomains()
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials());
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "Job Portal API Gateway", Version = "v1" });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Authorization header. Enter 'Bearer {token}'",
        Name = "Authorization", In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey, Scheme = "Bearer"
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        { new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" } }, Array.Empty<string>() }
    });
});

builder.Services.AddOcelot();

var app = builder.Build();

app.UseSerilogRequestLogging();
app.UseSwagger();
app.UseSwaggerUI(c => c.SwaggerEndpoint("/swagger/v1/swagger.json", "Job Portal API Gateway v1"));
app.UseCors("AllowFrontend");

// Short-circuit CORS preflight — Ocelot doesn't handle OPTIONS
app.Use(async (context, next) =>
{
    if (context.Request.Method == "OPTIONS")
    {
        context.Response.StatusCode = 204;
        return;
    }
    await next();
});

app.UseAuthentication();
app.UseAuthorization();
await app.UseOcelot();
app.Run();

record PublicKeyResponse(string PublicKey);
public partial class Program { }
