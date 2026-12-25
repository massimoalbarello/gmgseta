import { createFileRoute } from '@tanstack/react-router';
import type { Language } from '../../../shared/content';
import { Site } from '../site';

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { lang: Language } => ({
    lang: search.lang === 'en' ? 'en' : 'it',
  }),
  component: Home,
});
function Home() {
  const { lang } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <Site
      homepage={Route.useRouteContext().homepage}
      language={lang}
      onChange={(language) => {
        void navigate({
          search: { lang: language },
          hash: true,
          replace: true,
          resetScroll: false,
        });
      }}
    />
  );
}
