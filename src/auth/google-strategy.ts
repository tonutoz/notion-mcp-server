import passport from 'passport';
import { Strategy as GoogleStrategy, Profile, VerifyCallback } from 'passport-google-oauth20';
import { UserManager } from '../user-manager.js';
import { OAuthUserConfig } from '../types.js';
import { randomUUID } from 'crypto';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const GOOGLE_CALLBACK_URL = process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/auth/google/callback';

export function configureGoogleStrategy(userManager: UserManager) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
        callbackURL: GOOGLE_CALLBACK_URL,
      },
      async (accessToken: string, refreshToken: string, profile: Profile, done: VerifyCallback) => {
        try {
          // Check if user already exists
          const existingUser = await userManager.findByGoogleId(profile.id);

          if (existingUser) {
            // Update last access
            await userManager.updateLastAccess(existingUser.userId);
            return done(null, existingUser);
          }

          // Create new user
          const newUser: OAuthUserConfig = {
            userId: randomUUID(),
            googleId: profile.id,
            email: profile.emails?.[0]?.value || '',
            name: profile.displayName || '',
            picture: profile.photos?.[0]?.value,
            notionApiKey: '', // User will add this later
            createdAt: new Date().toISOString(),
            lastAccess: new Date().toISOString(),
          };

          // Save OAuth user
          await userManager.addOAuthUser(newUser);

          done(null, newUser);
        } catch (error) {
          done(error as Error);
        }
      }
    )
  );

  // Serialize user for session
  passport.serializeUser((user: any, done) => {
    done(null, user.userId);
  });

  // Deserialize user from session
  passport.deserializeUser(async (userId: string, done) => {
    try {
      const user = await userManager.getUser(userId);
      done(null, user);
    } catch (error) {
      done(error);
    }
  });
}
