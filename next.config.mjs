/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      // Old slug → new slug (renamed domains)
      { source: "/domein/immunologie",               destination: "/domein/chronische-immuunziekten",        permanent: true },
      { source: "/domein/neurologie",                destination: "/domein/neurologische-aandoeningen",      permanent: true },
      { source: "/domein/cardiologie",               destination: "/domein/cardiovasculaire-aandoeningen",   permanent: true },
      { source: "/domein/endocrinologie-metabolisme",destination: "/domein/stofwisseling-en-endocrinologie", permanent: true },
      { source: "/domein/respiratoire-ziekten",      destination: "/domein/longziekten-algemeen",            permanent: true },
      // Removed domains → closest remaining domain
      { source: "/domein/vaccins",                   destination: "/domein/infectieziekten",                 permanent: true },
      { source: "/domein/oogheelkunde",              destination: "/domein/neurologische-aandoeningen",      permanent: true },
      { source: "/domein/psychiatrie",               destination: "/domein/neurologische-aandoeningen",      permanent: true },
      { source: "/domein/zeldzame-ziekten",          destination: "/overzicht",                              permanent: true },
      { source: "/domein/vrouwengezondheid",         destination: "/overzicht",                              permanent: true },
      { source: "/domein/botgezondheid",             destination: "/domein/stofwisseling-en-endocrinologie", permanent: true },
      { source: "/domein/gastro-enterologie",        destination: "/domein/chronische-immuunziekten",        permanent: true },
      { source: "/domein/dermatologie",              destination: "/domein/chronische-immuunziekten",        permanent: true },
    ];
  },
};

export default nextConfig;
