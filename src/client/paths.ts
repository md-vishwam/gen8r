// Every in-app address, built in one place.
export const paths = {
  start: () => "/",
  learn: (brandId: string) => `/b/${brandId}/learn`,
  photos: (brandId: string) => `/b/${brandId}/photos`,
  making: (brandId: string) => `/b/${brandId}/making`,
  set: (brandId: string) => `/b/${brandId}/set`,
  looks: (brandId: string, pieceId: string) => `/b/${brandId}/piece/${pieceId}/looks`,
  edit: (brandId: string, pieceId: string) => `/b/${brandId}/piece/${pieceId}/edit`,
  keep: (brandId: string) => `/b/${brandId}/keep`,
  connect: (brandId: string) => `/b/${brandId}/connect`,
  publish: (brandId: string, pieceId: string) => `/b/${brandId}/piece/${pieceId}/publish`,
  plan: (brandId: string) => `/b/${brandId}/plan`,
  week: (brandId: string) => `/b/${brandId}/week`,
  help: (brandId: string) => `/b/${brandId}/help`,
  steps: () => "/dev/steps",
  gallery: () => "/dev/gallery",
};
