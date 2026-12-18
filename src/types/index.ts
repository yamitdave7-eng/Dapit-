export interface Business {
  id: string;
  name: string;
  category: 'Café & Dining' | 'Retail & Goods' | 'Tech & Innovation' | 'Services & Trades' | 'Arts & Culture' | 'Wellness & Fitness';
  tagline: string;
  description: string;
  address: string;
  neighborhood: string;
  phone: string;
  email: string;
  website: string;
  image: string;
  /** Additional listing photos; `image` remains the primary card/cover photo. */
  images?: string[];
  rating: number;
  /** Account that owns this listing, when created by a DAPIT member. */
  ownerId?: string;
  reviewsCount: number;
  adPlacement?: 'featured' | 'spotlight';
  adPlacementExpiresAt?: string;
  adDisplayOrder?: number;
  isVerified: boolean;
  openHours: string;
  tags: string[];
  hiringActive: boolean;
  activeJobsCount: number;
  activeEventsCount: number;
}

export interface Event {
  id: string;
  title: string;
  businessId: string;
  businessName: string;
  businessImage?: string;
  date: string;
  /** RSVP remains open through this instant; stored as UTC ISO text. */
  rsvpDeadlineAt?: string;
  time: string;
  location: string;
  neighborhood: string;
  category: 'Workshop' | 'Networking' | 'Arts & Culture' | 'Social & Meetup' | 'Career Fair';
  description: string;
  image: string;
  price: string;
  rsvpCount: number;
  capacity: number;
  attendees: string[];
  /** True only for the event owner or an administrator viewing this response. */
  isOrganizer?: boolean;
}

export interface EventAttendee {
  userId: string;
  displayName: string;
  avatarUrl: string;
  role: string;
  registeredAt: string;
  checkedInAt: string | null;
}

export interface Job {
  id: string;
  title: string;
  businessId: string;
  businessName: string;
  businessLogo?: string;
  location: string;
  neighborhood: string;
  workplaceType: 'On-site' | 'Hybrid' | 'Remote';
  jobType: 'Part-time' | 'Full-time' | 'Internship' | 'Contract';
  salaryRange: string;
  description: string;
  requirements: string[];
  benefits: string[];
  postedAt: string;
  deadline: string;
  applicantsCount: number;
}

export interface Application {
  id: string;
  jobId: string;
  jobTitle: string;
  businessId: string;
  businessName: string;
  applicantName: string;
  applicantUserId?: string;
  applicantEmail: string;
  applicantPhone: string;
  applicantRole: string;
  resumeSummary: string;
  portfolioUrl?: string;
  coverNote: string;
  status: 'Pending' | 'Reviewing' | 'Interviewing' | 'Accepted' | 'Rejected';
  appliedAt: string;
  /** True when this account can manage the listing this application belongs to. */
  isManagedByMe?: boolean;
}

export interface CommunityPost {
  id: string;
  /** Profile identity used to resolve the latest author details. */
  authorId?: string;
  authorName: string;
  authorRole: string;
  authorAvatar: string;
  title: string;
  content: string;
  category: 'Announcement' | 'Question' | 'Collaboration' | 'Local Recommendation';
  likes: number;
  commentsCount: number;
  createdAt: string;
  tags: string[];
  likedByMe?: boolean;
}

export interface CommunityComment {
  id: string;
  postId: string;
  userId: string;
  authorName: string;
  avatarUrl: string;
  body: string;
  createdAt: string;
}

export interface PublicMember {
  id: string;
  display_name: string;
  role: string;
  location: string;
  bio: string;
  avatar_url: string;
  following: boolean;
  friendStatus: 'none' | 'pending' | 'accepted' | 'incoming';
}

export interface TalentProfile {
  id: string;
  /** Account that owns this directory profile, when linked to a DAPIT member. */
  userId?: string;
  name: string;
  title: string;
  role: 'Student' | 'Recent Graduate' | 'Local Freelancer' | 'Career Changer';
  universityOrOrg: string;
  bio: string;
  skills: string[];
  lookingFor: string[];
  avatar: string;
  contactEmail: string;
  portfolioUrl?: string;
  isAvailable: boolean;
}

export type ActiveTab = 'all' | 'businesses' | 'events' | 'jobs' | 'talent' | 'messages' | 'community' | 'dashboard' | 'my-businesses';

export interface DirectMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

export interface MessageConversation {
  person: PublicMember;
  lastMessage: DirectMessage;
  unreadCount: number;
}

export type UserRole = 'student' | 'business_owner' | 'resident' | 'admin';
