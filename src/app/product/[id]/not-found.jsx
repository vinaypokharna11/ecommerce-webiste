import Link from 'next/link';
import { PackageX, ArrowLeft, Compass, Home } from 'lucide-react';

export const metadata = {
  title: 'Product Not Found | Nakoda Imitation',
  description: 'This product link may be invalid or expired, or the item may no longer be available.',
};

export default function ProductNotFound() {
  return (
    <div className="min-h-screen bg-[#FBFBFD] text-[#1D1D1F] flex flex-col justify-between font-sans selection:bg-[#1D1D1F] selection:text-white">
      <header className="w-full border-b border-black/[0.06] bg-white/90 backdrop-blur-md py-4 px-5 sm:px-10 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#1D1D1F] text-white flex items-center justify-center font-bold text-sm">
            N
          </div>
          <span className="font-extrabold text-sm sm:text-base tracking-tight text-[#1D1D1F]">
            Nakoda Imitation
          </span>
        </Link>
        <Link
          href="/?tab=catalog"
          className="text-xs font-semibold text-[#6E6E73] hover:text-[#1D1D1F] transition-colors inline-flex items-center gap-1.5"
        >
          <Home className="w-3.5 h-3.5" />
          <span>Browse Catalog</span>
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full text-center bg-white rounded-3xl border border-black/[0.06] shadow-sm p-7 sm:p-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#F5F5F7] text-[#1D1D1F] mb-5 border border-black/[0.05]">
            <PackageX className="w-8 h-8 text-[#52525B]" aria-hidden="true" />
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-[#1D1D1F] tracking-tight mb-2">
            Product Not Found
          </h1>
          <p className="text-xs sm:text-sm text-[#6E6E73] max-w-sm mx-auto mb-7 leading-relaxed">
            The product you are looking for may have been removed or archived, or the shared link may be incorrect.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/?tab=catalog"
              className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#1D1D1F] text-white text-xs sm:text-sm font-semibold hover:bg-black active:scale-95 transition-all inline-flex items-center justify-center gap-2 shadow-xs"
            >
              <Compass className="w-4 h-4" />
              <span>Back to Catalog</span>
            </Link>
            <Link
              href="/"
              className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#F5F5F7] text-[#1D1D1F] text-xs sm:text-sm font-semibold hover:bg-[#E8E8ED] active:scale-95 transition-all inline-flex items-center justify-center gap-2 border border-black/[0.05]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return Home</span>
            </Link>
          </div>
        </div>
      </main>

      <footer className="py-6 text-center text-xs text-[#86868B] border-t border-black/[0.05]">
        © {new Date().getFullYear()} Nakoda Imitation. All rights reserved.
      </footer>
    </div>
  );
}
