/* eslint-disable @typescript-eslint/no-require-imports */
import React from 'react';
import { SvgXml } from 'react-native-svg';
export const searchAssets = {
  headerBus: require('../../shared/assets/search/header-bus.svg') as string,
  logo: require('../../shared/assets/search/logo.png') as number,
  collapse: require('../../shared/assets/search/collapse.svg') as string,
  headerLine: require('../../shared/assets/search/header-line.svg') as string,
  glow: require('../../shared/assets/search/header-glow.png') as number,
  back: require('../../shared/assets/search/back.svg') as string,
  bus: require('../../shared/assets/search/bus.svg') as string,
  background: require('../../shared/assets/search/ticket-shape.png') as number,
  line: require('../../shared/assets/search/route-line.svg') as string,
  divider: require('../../shared/assets/search/divider.svg') as string,
  home: require('../../shared/assets/search/home.svg') as string,
  search: require('../../shared/assets/search/search.svg') as string,
  journey: require('../../shared/assets/search/journey.svg') as string,
  ticket: require('../../shared/assets/search/ticket.svg') as string,
  account: require('../../shared/assets/search/account.svg') as string,
  close: require('../../shared/assets/search/close.svg') as string,
  chevron: require('../../shared/assets/search/chevron.svg') as string,
  catalogChevron: require('../../shared/assets/search/catalog-chevron.svg') as string,
};
export function SearchIcon({
  source,
  width = 20,
  height = width,
}: {
  source: string;
  width?: number | string;
  height?: number | string;
}): React.ReactElement {
  return <SvgXml xml={source} width={width} height={height} />;
}
