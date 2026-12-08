export type ParkConfig = {
  id: string
  name: string
  shortName: string
  resort: 'Universal' | 'Disney'
  /** IANA zone the park runs on, used to group wait history by local hour. */
  timezone: string
}

// Park IDs come from the ThemeParks.wiki destinations API (https://api.themeparks.wiki/v1/destinations)
export const PARKS: ParkConfig[] = [
  {
    id: 'bc4005c5-8c7e-41d7-b349-cdddf1796427',
    name: 'Universal Studios Hollywood',
    shortName: 'Studios Hollywood',
    resort: 'Universal',
    timezone: 'America/Los_Angeles',
  },
  {
    id: '7340550b-c14d-4def-80bb-acdb51d49a66',
    name: 'Disneyland Park',
    shortName: 'Disneyland',
    resort: 'Disney',
    timezone: 'America/Los_Angeles',
  },
  {
    id: '832fcd51-ea19-4e77-85c7-75d5843b127c',
    name: 'Disney California Adventure',
    shortName: 'California Adventure',
    resort: 'Disney',
    timezone: 'America/Los_Angeles',
  },
  {
    id: 'eb3f4560-2383-4a36-9152-6b3e5ed6bc57',
    name: 'Universal Studios Florida',
    shortName: 'Studios Florida',
    resort: 'Universal',
    timezone: 'America/New_York',
  },
  {
    id: '267615cc-8943-4c2a-ae2c-5da728ca591f',
    name: 'Universal Islands of Adventure',
    shortName: 'Islands of Adventure',
    resort: 'Universal',
    timezone: 'America/New_York',
  },
  {
    id: '12dbb85b-265f-44e6-bccf-f1faa17211fc',
    name: 'Universal Epic Universe',
    shortName: 'Epic Universe',
    resort: 'Universal',
    timezone: 'America/New_York',
  },
]

export function getPark(id: string) {
  return PARKS.find((p) => p.id === id)
}
