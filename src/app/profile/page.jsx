import { redirect } from 'next/navigation';

export const metadata = {
  title: 'My Account & Orders — Nakoda Imitation',
  description: 'Manage your profile, view past orders, track shipments, and update delivery addresses.',
};

export default function ProfileRoutePage() {
  redirect('/?tab=profile');
}
