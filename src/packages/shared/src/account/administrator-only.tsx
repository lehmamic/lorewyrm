import type { ReactNode } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import type { administratorOnlyQuery } from './__generated__/administratorOnlyQuery.graphql';

type AdministratorOnlyProps = {
  children: ReactNode;
  otherwise?: ReactNode;
};

export function AdministratorOnly({ children, otherwise = null }: AdministratorOnlyProps) {
  const data = useLazyLoadQuery<administratorOnlyQuery>(
    graphql`
      query administratorOnlyQuery {
        viewer {
          id
          isAdministrator
        }
      }
    `,
    {},
  );

  return data.viewer.isAdministrator ? children : otherwise;
}
