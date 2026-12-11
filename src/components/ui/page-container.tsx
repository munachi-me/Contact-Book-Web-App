export function PageContainer({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className ? `page-content ${className}` : "page-content"}>{children}</div>;
}
