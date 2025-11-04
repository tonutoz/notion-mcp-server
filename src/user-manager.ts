import { readFile, writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import { createHash, randomBytes } from 'crypto';
import { UserConfig, OAuthUserConfig, UserStore, isOAuthUser } from './types.js';

const USERS_FILE = './users.json';

export class UserManager {
  private users: UserStore = {};

  async initialize(): Promise<void> {
    if (existsSync(USERS_FILE)) {
      const data = await readFile(USERS_FILE, 'utf-8');
      this.users = JSON.parse(data);
    }
  }

  async save(): Promise<void> {
    await writeFile(USERS_FILE, JSON.stringify(this.users, null, 2));
  }

  generateUserId(): string {
    return randomBytes(16).toString('hex');
  }

  hashApiKey(apiKey: string): string {
    return createHash('sha256').update(apiKey).digest('hex');
  }

  async addUser(notionApiKey: string): Promise<string> {
    const userId = this.generateUserId();
    const hashedKey = this.hashApiKey(notionApiKey);

    this.users[userId] = {
      userId,
      notionApiKey: hashedKey,
      createdAt: new Date().toISOString(),
    };

    await this.save();
    return userId;
  }

  async updateUser(userId: string, notionApiKey: string): Promise<void> {
    if (!this.users[userId]) {
      throw new Error('User not found');
    }

    this.users[userId].notionApiKey = this.hashApiKey(notionApiKey);
    this.users[userId].lastAccess = new Date().toISOString();
    await this.save();
  }

  async getUser(userId: string): Promise<UserConfig | null> {
    return this.users[userId] || null;
  }

  async validateUser(userId: string, notionApiKey: string): Promise<boolean> {
    const user = this.users[userId];
    if (!user) return false;

    const hashedKey = this.hashApiKey(notionApiKey);
    return user.notionApiKey === hashedKey;
  }

  async updateLastAccess(userId: string): Promise<void> {
    if (this.users[userId]) {
      this.users[userId].lastAccess = new Date().toISOString();
      await this.save();
    }
  }

  async deleteUser(userId: string): Promise<boolean> {
    if (this.users[userId]) {
      delete this.users[userId];
      await this.save();
      return true;
    }
    return false;
  }

  /**
   * Add OAuth user (for Google sign-in)
   */
  async addOAuthUser(user: OAuthUserConfig): Promise<void> {
    this.users[user.userId] = user;
    await this.save();
  }

  /**
   * Find user by Google ID
   */
  async findByGoogleId(googleId: string): Promise<OAuthUserConfig | null> {
    for (const userId in this.users) {
      const user = this.users[userId];
      if (isOAuthUser(user) && user.googleId === googleId) {
        return user;
      }
    }
    return null;
  }

  /**
   * Update user's Notion API key (for both legacy and OAuth users)
   * @param userId The user ID
   * @param notionApiKey The Notion API key (will be hashed before storage)
   * @returns true if successful, false if user not found
   */
  async updateNotionApiKey(userId: string, notionApiKey: string): Promise<boolean> {
    const user = this.users[userId];
    if (!user) {
      return false;
    }

    // Hash the API key before storing
    user.notionApiKey = this.hashApiKey(notionApiKey);
    user.lastAccess = new Date().toISOString();
    await this.save();
    return true;
  }

  /**
   * Get all users (both legacy and OAuth)
   */
  getAllUsers(): (UserConfig | OAuthUserConfig)[] {
    return Object.values(this.users);
  }
}
