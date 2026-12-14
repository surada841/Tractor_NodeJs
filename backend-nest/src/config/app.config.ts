export interface AppConfig {
  nodeEnv: string;
  port: number;
  timezone: string;
  jwt: {
    secret: string;
    ttlHours: number;
  };
  cors: {
    allowedOrigins: string[];
  };
  publicVerifyBaseUrl: string;
  receipt: {
    storageDir: string;
    signingSecret: string;
  };
  bootstrap: {
    adminEmail: string;
    adminName: string;
    adminMobile: string;
    adminPassword: string;
  };
  vaartix: {
    apiKey: string;
    apiUrl: string;
    fromEmail: string;
  };
  razorpay: {
    keyId: string;
    keySecret: string;
    webhookSecret: string;
  };
  password: {
    minLength: number;
  };
}

export function loadAppConfig(): AppConfig {
  const rawOrigins = process.env.APP_CORS_ALLOWED_ORIGINS || process.env.FRONTEND_URL || 'http://localhost:8080';
  const origins = rawOrigins
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const capOrigin of ['https://localhost', 'capacitor://localhost', 'http://localhost']) {
    if (!origins.includes(capOrigin)) {
      origins.push(capOrigin);
    }
  }

  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || process.env.SERVER_PORT || '8081', 10),
    timezone: process.env.APP_BUSINESS_TIMEZONE || 'Asia/Kolkata',
    jwt: {
      secret:
        process.env.JWT_SECRET ||
        process.env.APP_JWT_SECRET ||
        'dev-only-jwt-secret-key-please-override-in-env-32chars',
      ttlHours: parseInt(process.env.APP_JWT_TTL_HOURS || '12', 10),
    },
    cors: {
      allowedOrigins: origins,
    },
    publicVerifyBaseUrl: (process.env.APP_PUBLIC_VERIFY_BASE_URL || process.env.FRONTEND_URL || 'http://localhost:8080').replace(
      /\/$/,
      '',
    ),
    receipt: {
      storageDir: process.env.UPLOAD_DIRECTORY || process.env.APP_RECEIPT_STORAGE_DIR || './storage/receipts',
      signingSecret:
        process.env.APP_RECEIPT_SIGNING_SECRET || 'dev-only-receipt-signing-secret-override-32chars',
    },
    bootstrap: {
      adminEmail: process.env.APP_BOOTSTRAP_ADMIN_EMAIL || 'suradaganesh841@gmail.com',
      adminName: process.env.APP_BOOTSTRAP_ADMIN_NAME || 'Surada Ganesh',
      adminMobile: process.env.APP_BOOTSTRAP_ADMIN_MOBILE || '9000000001',
      adminPassword: process.env.APP_BOOTSTRAP_ADMIN_PASSWORD || '',
    },
    vaartix: {
      apiKey: process.env.VAARTIX_API_KEY || '',
      apiUrl: process.env.VAARTIX_API_URL || 'https://api.vaartix.com/emails',
      fromEmail: process.env.VAARTIX_FROM_EMAIL || 'Tractor Expo <noreply@primesecto.shop>',
    },
    razorpay: {
      keyId: process.env.RAZORPAY_KEY_ID || '',
      keySecret: process.env.RAZORPAY_KEY_SECRET || '',
      webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
    },
    password: {
      minLength: parseInt(process.env.APP_PASSWORD_MIN_LENGTH || '8', 10),
    },
  };
}
