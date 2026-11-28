// Where investors find discounted homes. We link out to the official sites
// and never copy or scrape their listings. Rules change, so every note tells
// the user to confirm on the official site.

export type DealSource = {
  id: string;
  name: string;
  owner: string;
  url: string;
  what: string;
  investorRule: string;
  tip: string;
};

export const DEAL_SOURCES: DealSource[] = [
  {
    id: "hud",
    name: "HUD Homes",
    owner: "U.S. Dept. of Housing and Urban Development",
    url: "https://www.hudhomestore.gov/",
    what: "Homes HUD took back after an FHA-insured loan went into foreclosure.",
    investorRule: "Owner-occupant buyers get an exclusive bidding period first (often about 30 days). Investors can bid after that, usually through a HUD-registered agent.",
    tip: "Many sell as-is. Homes that stay unsold get price cuts, which is often where investor deals are.",
  },
  {
    id: "homepath",
    name: "Fannie Mae HomePath",
    owner: "Fannie Mae",
    url: "https://homepath.fanniemae.com/",
    what: "Foreclosed homes owned by Fannie Mae.",
    investorRule: "A First Look period (currently 30 days) is reserved for owner-occupants and some nonprofits. Investors can offer after it ends.",
    tip: "Filter by days on market. Homes past First Look are open to investor offers.",
  },
  {
    id: "homesteps",
    name: "Freddie Mac HomeSteps",
    owner: "Freddie Mac",
    url: "https://www.homesteps.com/",
    what: "Foreclosed homes owned by Freddie Mac.",
    investorRule: "Has a First Look period for owner-occupants before investors can offer.",
    tip: "Listings are marketed through local listing agents. Ask about price reductions.",
  },
  {
    id: "usda",
    name: "USDA Rural Homes",
    owner: "U.S. Dept. of Agriculture",
    url: "https://www.resales.usda.gov/",
    what: "Foreclosed homes in rural areas from USDA home loans.",
    investorRule: "Some homes are offered to program-eligible buyers first. Others are open to anyone.",
    tip: "Often less competition than city listings.",
  },
  {
    id: "va",
    name: "VA Homes (Vendee)",
    owner: "U.S. Dept. of Veterans Affairs, via Vendee Resource Management",
    url: "https://vrmproperties.com/",
    what: "Homes the VA acquired after VA-backed loans foreclosed.",
    investorRule: "Generally open to all buyers, including investors. You don't need to be a veteran.",
    tip: "Some come with special financing offers.",
  },
  {
    id: "gsa",
    name: "Government auctions (GSA)",
    owner: "U.S. General Services Administration",
    url: "https://realestatesales.gov/",
    what: "Federal surplus and seized property sold at online auction.",
    investorRule: "Open to the public. Usually requires a registration deposit.",
    tip: "Read the bid terms closely. Many sales are final and as-is.",
  },
  {
    id: "tax_sale",
    name: "County tax sales",
    owner: "Your county treasurer or tax collector",
    url: "https://www.google.com/search?q=county+tax+deed+sale+list",
    what: "Homes sold because property taxes went unpaid. Rules differ by state (tax deeds vs. tax liens).",
    investorRule: "Open to the public. Some states let the owner buy the home back for a period after the sale.",
    tip: "Search your county name plus \"tax sale\". Check title, liens and redemption rules before you bid.",
  },
  {
    id: "auction",
    name: "Foreclosure auctions",
    owner: "Private auction sites and county courthouse sales",
    url: "https://www.auction.com/",
    what: "Bank-owned homes and foreclosure sales at auction.",
    investorRule: "Open to investors. Often cash only, no inspections, sold as-is.",
    tip: "Budget for hidden repairs. Use the worst-case numbers in the analyzer.",
  },
];

export const SOURCE_OPTIONS: { id: string; label: string }[] = [
  { id: "", label: "Not set" },
  ...DEAL_SOURCES.map((s) => ({ id: s.id, label: s.name })),
  { id: "mls", label: "Regular listing (MLS)" },
  { id: "off_market", label: "Off-market / direct to seller" },
  { id: "wholesaler", label: "Wholesaler" },
  { id: "other", label: "Other" },
];

export const sourceById = (id: string | null | undefined) => DEAL_SOURCES.find((s) => s.id === id);
export const sourceLabel = (id: string | null | undefined) => SOURCE_OPTIONS.find((s) => s.id === (id ?? ""))?.label ?? "Other";
