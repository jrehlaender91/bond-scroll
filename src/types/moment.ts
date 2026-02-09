export interface Moment {
  id: string;
  title: string;
  date: string;
  text: string;
  location?: string;
  images: string[]; // base64 data URLs
  createdAt: string;
  createdBy: string;
}

export interface UserProfile {
  name: string;
  partnerId?: string;
}
