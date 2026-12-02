import { existsSync, readFileSync } from 'node:fs';

import type { Credential } from 'firebase-admin/app';
import { getApps, initializeApp } from 'firebase-admin/app';
import type { Messaging } from 'firebase-admin/messaging';
import { getMessaging } from 'firebase-admin/messaging';
import { JWT } from 'google-auth-library';

import type { ExternalServicesConfig } from './config/types.js';

const FIREBASE_SCOPES = [
  'https://www.googleapis.com/auth/cloud-platform',
  'https://www.googleapis.com/auth/firebase.database',
  'https://www.googleapis.com/auth/firebase.messaging',
  'https://www.googleapis.com/auth/identitytoolkit',
  'https://www.googleapis.com/auth/userinfo.email',
];

export type FirebaseContext = {
  firebaseMessaging: Messaging | null;
  isFirebaseEnabled: boolean;
  getWebBaseUrl: () => string;
  getWebBaseUrlWithPath: (path: string) => string;
  getWebIconImageUrl: () => string;
};

type ServiceAccountKey = {
  clientEmail: string;
  privateKey: string;
  projectId: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string | null {
  const value = Reflect.get(record, key);
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function readServiceAccountKey(path: string): ServiceAccountKey {
  const contents = readFileSync(path, 'utf8');
  const parsed: unknown = JSON.parse(contents);
  if (!isRecord(parsed)) {
    throw new Error('Firebase admin JSON must be an object');
  }
  const type = readString(parsed, 'type');
  const clientEmail = readString(parsed, 'client_email');
  const privateKey = readString(parsed, 'private_key');
  const projectId = readString(parsed, 'project_id');
  if (
    type !== 'service_account' ||
    clientEmail === null ||
    privateKey === null ||
    projectId === null
  ) {
    throw new Error(
      'Firebase admin JSON must be a service account with client_email, private_key, and project_id'
    );
  }
  return { clientEmail, privateKey, projectId };
}

function serviceAccountCredential(account: ServiceAccountKey): Credential {
  const jwt = new JWT({
    email: account.clientEmail,
    key: account.privateKey,
    scopes: FIREBASE_SCOPES,
  });
  return {
    async getAccessToken() {
      const result = await jwt.getAccessToken();
      const accessToken = result.token;
      if (accessToken === null || accessToken === undefined || accessToken.length === 0) {
        throw new Error('Firebase service account access token was empty');
      }
      const expiryDate = jwt.credentials.expiry_date;
      const expiresIn =
        typeof expiryDate === 'number'
          ? Math.max(0, Math.round((expiryDate - Date.now()) / 1000))
          : 3600;
      return { access_token: accessToken, expires_in: expiresIn };
    },
  };
}

/**
 * Creates a Firebase context with the provided configuration.
 * This is the factory function that should be called from the app level.
 *
 * @param config - The external services configuration (from app-level env vars)
 * @returns FirebaseContext with initialized Firebase admin and helper functions
 */
export function createFirebaseContext(config: ExternalServicesConfig): FirebaseContext {
  let firebaseMessagingInstance: Messaging | null = null;
  let isFirebaseEnabled = false;
  const shouldLogConfigNotice =
    process.env.NODE_ENV !== 'production' || process.env.LOG_LEVEL === 'debug';

  if (!config.firebase.notifications_enabled) {
    if (shouldLogConfigNotice) {
      console.warn('Firebase notifications are disabled in the configuration.');
    }
  } else {
    if (shouldLogConfigNotice) {
      // eslint-disable-next-line no-console -- startup status, not a warning
      console.info('Firebase notifications are enabled in the configuration.');
    }

    if (!config.firebase.admin_json_key_path || config.firebase.admin_json_key_path.trim() === '') {
      console.error(
        'Firebase Admin Initialization Failed: admin_json_key_path is required when firebase notifications are enabled'
      );
      firebaseMessagingInstance = null;
      isFirebaseEnabled = false;
    } else {
      const adminJsonPath = config.firebase.admin_json_key_path.trim();
      if (!existsSync(adminJsonPath)) {
        console.error(
          'Firebase Admin Initialization Failed: admin JSON key file not found at',
          adminJsonPath
        );
        firebaseMessagingInstance = null;
        isFirebaseEnabled = false;
      } else {
        try {
          if (getApps().length === 0) {
            const serviceAccount = readServiceAccountKey(adminJsonPath);
            initializeApp({
              credential: serviceAccountCredential(serviceAccount),
              projectId: serviceAccount.projectId,
            });
            // eslint-disable-next-line no-console -- startup status, not a warning
            console.info('Firebase Admin Initialized Successfully');
          }

          firebaseMessagingInstance = getMessaging();
          isFirebaseEnabled = true;
        } catch (error) {
          console.error('Firebase Admin Initialization Failed:', error);
          firebaseMessagingInstance = null;
          isFirebaseEnabled = false;
        }
      }
    }
  }

  const getWebBaseUrl = (): string => {
    return `${config.web.protocol}://${config.web.host}`;
  };

  const getWebBaseUrlWithPath = (path: string): string => {
    const baseUrl = getWebBaseUrl();
    return `${baseUrl}${path}`;
  };

  const getWebIconImageUrl = (): string => (config.web.icon_image_url ?? '').trim();

  return {
    firebaseMessaging: firebaseMessagingInstance,
    isFirebaseEnabled,
    getWebBaseUrl,
    getWebBaseUrlWithPath,
    getWebIconImageUrl,
  };
}
