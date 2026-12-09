import React from 'react';
import { GoldPriceLogo, GoldPriceLogoProps } from './brand/GoldPriceLogo';

export type GoldPulseLogoProps = GoldPriceLogoProps;

export const GoldPulseLogo: React.FC<GoldPulseLogoProps> = (props) => {
  return <GoldPriceLogo {...props} />;
};

export default GoldPulseLogo;
