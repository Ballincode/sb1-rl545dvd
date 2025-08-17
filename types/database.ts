export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          name: string;
          username: string;
          sports: string[];
          position: string;
          location: string;
          bio: string;
          website: string;
          coach: string;
          avatar_url: string;
          cover_image_url: string;
          verified: boolean;
          height: string;
          weight: string;
          birth_date: string;
          followers_count: number;
          following_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          name: string;
          username: string;
          sports?: string[];
          position?: string;
          location?: string;
          bio?: string;
          website?: string;
          coach?: string;
          avatar_url?: string;
          cover_image_url?: string;
          verified?: boolean;
          height?: string;
          weight?: string;
          birth_date?: string;
          followers_count?: number;
          following_count?: number;
        };
        Update: {
          name?: string;
          username?: string;
          sports?: string[];
          position?: string;
          location?: string;
          bio?: string;
          website?: string;
          coach?: string;
          avatar_url?: string;
          cover_image_url?: string;
          verified?: boolean;
          height?: string;
          weight?: string;
          birth_date?: string;
          followers_count?: number;
          following_count?: number;
          updated_at?: string;
        };
      };
      posts: {
        Row: {
          id: string;
          user_id: string;
          content: string;
          post_type: 'training' | 'achievement' | 'opportunity' | 'event';
          location: string;
          sports: string[];
          likes_count: number;
          comments_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          content: string;
          post_type?: 'training' | 'achievement' | 'opportunity' | 'event';
          location?: string;
          sports?: string[];
        };
        Update: {
          content?: string;
          post_type?: 'training' | 'achievement' | 'opportunity' | 'event';
          location?: string;
          sports?: string[];
          updated_at?: string;
        };
      };
      post_comments: {
        Row: {
          id: string;
          post_id: string;
          user_id: string;
          content: string;
          created_at: string;
          updated_at: string;
          parent_id: string | null;
          edited_at: string | null;
          is_deleted: boolean;
          likes_count: number;
          replies_count: number;
        };
        Insert: {
          post_id: string;
          user_id: string;
          content: string;
          parent_id?: string | null;
        };
        Update: {
          content?: string;
          edited_at?: string | null;
          is_deleted?: boolean;
          updated_at?: string;
        };
      };
      post_media: {
        Row: {
          id: string;
          post_id: string;
          media_url: string;
          media_type: 'image' | 'video';
          file_size: number | null;
          original_filename: string | null;
          mime_type: string | null;
          upload_platform: string;
          created_at: string;
        };
        Insert: {
          post_id: string;
          media_url: string;
          media_type: 'image' | 'video';
          file_size?: number | null;
          original_filename?: string | null;
          mime_type?: string | null;
          upload_platform?: string;
        };
        Update: {
          media_url?: string;
          media_type?: 'image' | 'video';
          file_size?: number | null;
          original_filename?: string | null;
          mime_type?: string | null;
          upload_platform?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
  };
}