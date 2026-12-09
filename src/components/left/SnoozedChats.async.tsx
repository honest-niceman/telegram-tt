import type { OwnProps } from './SnoozedChats';

import { Bundles } from '../../util/moduleLoader';

import useModuleLoader from '../../hooks/useModuleLoader';

import Loading from '../ui/Loading';

const SnoozedChatsAsync = (props: OwnProps) => {
  const SnoozedChats = useModuleLoader(Bundles.Extra, 'SnoozedChats');

  return SnoozedChats ? <SnoozedChats {...props} /> : <Loading />;
};

export default SnoozedChatsAsync;
