interface TagProps {
  children: React.ReactNode;
  className?: string;
}

export default function Tag({ children, className = '' }: TagProps) {
  return (
    <span
      className={`inline-block font-mono text-[11px] uppercase tracking-[0.08em] text-[#A8AFA4] px-2.5 py-0.5 border border-[#2A2F26] bg-[#131612] rounded-none hover:border-[#CCFF00]/40 hover:text-[#CCFF00] transition-colors duration-150 ${className}`}
    >
      {children}
    </span>
  );
}
