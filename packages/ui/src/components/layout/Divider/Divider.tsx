import { Divider as OrgDivider } from '@podverse/org-react-web';

export type DividerProps = {
  className?: string;
  withSpacing?: boolean;
};

export function Divider({ className, withSpacing = false }: DividerProps) {
  return <OrgDivider className={className} withSpacing={withSpacing} />;
}
