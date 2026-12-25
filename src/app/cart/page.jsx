import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Shopping Cart & Checkout — Nakoda Imitation',
  description: 'View items in your cart, apply discount coupons, and complete instant WhatsApp checkout at Nakoda Imitation.',
};

export default function CartRoutePage() {
  redirect('/?tab=cart');
}
