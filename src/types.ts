// Basic user configuration (legacy)
export interface UserConfig {
  userId: string;
  notionApiKey: string;
  createdAt: string;
  lastAccess?: string;
}

// OAuth user configuration (Google)
export interface OAuthUserConfig extends UserConfig {
  googleId: string;
  email: string;
  name: string;
  picture?: string;
}

export interface UserStore {
  [userId: string]: UserConfig | OAuthUserConfig;
}

// Type guard to check if user is OAuth user
export function isOAuthUser(user: UserConfig | OAuthUserConfig): user is OAuthUserConfig {
  return 'googleId' in user;
}

export interface NotionPage {
  id: string;
  title: string;
  url: string;
  createdTime: string;
  lastEditedTime: string;
}

export interface NotionDatabase {
  id: string;
  title: string;
  url: string;
  properties: Record<string, any>;
}

export interface SearchParams {
  query?: string;
  filter?: {
    value: 'page' | 'database';
    property: 'object';
  };
  sort?: {
    direction: 'ascending' | 'descending';
    timestamp: 'last_edited_time';
  };
  page_size?: number;
}
