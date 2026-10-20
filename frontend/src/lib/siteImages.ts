export const siteImages = {
  hero: {
    src: "/images/Fashion_model_in_luxury_studio_20261003220051.jpg",
    alt: "Model wearing elegant Kora & Thread outfit in luxury studio setting",
    width: 1920,
    height: 1080,
  },
  categories: {
    women: {
      src: "/images/Model_wearing_elegant_top_20261003224019.jpg",
      alt: "Model wearing elegant women's top",
      width: 800,
      height: 1000,
    },
    men: {
      src: "/images/Model_wearing_fashionable_outerwear_20261003224900.jpg",
      alt: "Model wearing fashionable men's outerwear",
      width: 800,
      height: 1000,
    },
    accessories: {
      src: "/images/Satin_draped_blouse_close_up_20261006041250.jpg",
      alt: "Close up of satin draped blouse fabric detail",
      width: 800,
      height: 800,
    },
    newArrivals: {
      src: "/images/Model_wearing_white_oversized_shirt_20261006042611.jpg",
      alt: "Model wearing white oversized shirt",
      width: 800,
      height: 1000,
    },
  },
  promo: {
    banner: {
      src: "/images/Two_fashion_models_posing_20261006035946.jpg",
      alt: "Two fashion models posing together in studio",
      width: 1920,
      height: 800,
    },
  },
  brand: {
    story: {
      src: "/images/Designer_working_in_modern_studio_20261006040113.jpg",
      alt: "Designer working in modern studio, crafting garments",
      width: 1200,
      height: 800,
    },
    values: [
      {
        src: "/images/Linen_blazer_fabric_detail_20261006035703.jpg",
        alt: "Close up of linen blazer fabric texture showing quality craftsmanship",
        width: 600,
        height: 600,
      },
      {
        src: "/images/Satin_draped_blouse_close-up_20261006040656.jpg",
        alt: "Close up of satin blouse draping detail",
        width: 600,
        height: 600,
      },
      {
        src: "/images/Model_wearing_garment_in_studio_20261006035248.jpg",
        alt: "Model wearing garment in studio showing fit and movement",
        width: 600,
        height: 800,
      },
    ],
  },
  auth: {
    sideImage: {
      src: "/images/Model_wearing_sophisticated_outfit_20261003225257.jpg",
      alt: "Model wearing sophisticated outfit in studio lighting",
      width: 800,
      height: 1200,
    },
  },
  emptyStates: {
    cart: {
      src: "/images/Woman_wearing_ivory_satin_blouse_20261006041014.jpg",
      alt: "Woman wearing ivory satin blouse, smiling",
      width: 400,
      height: 500,
    },
    wishlist: {
      src: "/images/Model_wearing_fashionable_bottoms_20261003224128.jpg",
      alt: "Model wearing fashionable bottoms",
      width: 400,
      height: 500,
    },
    orders: {
      src: "/images/Model_wearing_beige_linen_blazer_20261006035445.jpg",
      alt: "Model wearing beige linen blazer",
      width: 400,
      height: 500,
    },
    search: {
      src: "/images/Woman_wearing_oversized_white_shirt_20261006042313.jpg",
      alt: "Woman wearing oversized white shirt",
      width: 400,
      height: 500,
    },
    error404: {
      src: "/images/Linen_blazer_fabric_detail_20261006035703.jpg",
      alt: "Close up of linen fabric texture",
      width: 400,
      height: 400,
    },
  },
  corsetSeries: [
    {
      src: "/images/Model_wearing_sculpted_corset_top_20261006041900.jpg",
      alt: "Model wearing sculpted corset top - view 1",
      width: 800,
      height: 1000,
    },
    {
      src: "/images/Model_wearing_sculpted_corset_top_20261006041929.jpg",
      alt: "Model wearing sculpted corset top - view 2",
      width: 800,
      height: 1000,
    },
    {
      src: "/images/Model_wearing_sculpted_corset_top_20261006042004.jpg",
      alt: "Model wearing sculpted corset top - view 3",
      width: 800,
      height: 1000,
    },
    {
      src: "/images/Model_wearing_sculpted_corset_top_20261006042037.jpg",
      alt: "Model wearing sculpted corset top - view 4",
      width: 800,
      height: 1000,
    },
  ],
} as const;

export type SiteImages = typeof siteImages;