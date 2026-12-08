declare module "*.svg" {
  const asset: string | { src: string; width: number; height: number };
  export default asset;
}

declare module "*.module.scss" {
  const classes: Readonly<Record<string, string>>;
  export default classes;
}
