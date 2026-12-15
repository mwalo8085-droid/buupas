export type Partner = {
  file: string;
  alt: string;
  /** Rendered logo height in px, as set on the source site. */
  h: number;
};

export type Destination = {
  city: string;
  country: string;
  /** Image file inside /public/images/cities */
  image: string;
  /** Bootstrap-style column span out of 12 at desktop. */
  span: 3 | 4 | 5;
};

export type Stat = {
  label: string;
  value: string;
  caption: string;
};

export type FooterColumn = {
  title: string;
  links: { label: string; href: string }[];
};

