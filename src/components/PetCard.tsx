import { PawPrint } from 'lucide-react';
import { useState } from 'react';
import type { Product } from '../types';

interface PetCardProps {
  product: Product;
  onBuy: (product: Product) => void;
}

export function PetCard({ product, onBuy }: PetCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#EAE3DC] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F6F1EC]">
        {!imgFailed && product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#FDEAF0] via-[#F7F3EF] to-[#EDEAF8] text-[#9B8D92]">
            <PawPrint className="h-8 w-8 opacity-60" aria-hidden="true" />
            <span className="text-xs font-medium">{product.name}</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-lg font-semibold text-[#2C2528] leading-snug">
              {product.name}
            </h3>
            <span className="font-mono-tabular shrink-0 text-sm font-semibold text-[#B33D5E]">
              {product.price.toLocaleString()} Bucks
            </span>
          </div>

          {product.description && (
            <p className="mt-2 text-sm leading-relaxed text-[#6E6367] line-clamp-2">
              {product.description}
            </p>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-[#F3EEE9] flex items-center justify-between gap-3">
          <span className="text-xs text-[#8A7F83]">Adopt Me Pet</span>
          <button
            type="button"
            onClick={() => onBuy(product)}
            className="rounded-xl bg-[#D95D7E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#C24668] active:scale-[0.99] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D95D7E] focus-visible:ring-offset-2"
          >
            Buy
          </button>
        </div>
      </div>
    </article>
  );
}
