/**
 * Country-specific net-banking catalogues.
 *
 * Net banking is only offered for banks that serve the destination country.
 * The catalogue is configuration, not business logic, so a real PSP adapter can
 * replace it with the bank list returned by the provider's API.
 */

const bank = (code, name) => ({ code, name });

export const COUNTRY_BANKS = {
  IN: [
    bank('HDFC_IN', 'HDFC Bank'),
    bank('ICICI_IN', 'ICICI Bank'),
    bank('SBI_IN', 'State Bank of India'),
    bank('AXIS_IN', 'Axis Bank'),
    bank('KOTAK_IN', 'Kotak Mahindra Bank'),
    bank('PNB_IN', 'Punjab National Bank'),
    bank('BOB_IN', 'Bank of Baroda'),
    bank('YES_IN', 'Yes Bank'),
    bank('IDFC_IN', 'IDFC First Bank'),
    bank('CANARA_IN', 'Canara Bank'),
  ],
  AE: [
    bank('ENBD_AE', 'Emirates NBD'),
    bank('FAB_AE', 'First Abu Dhabi Bank'),
    bank('ADCB_AE', 'Abu Dhabi Commercial Bank'),
    bank('MASHREQ_AE', 'Mashreq Bank'),
    bank('DIB_AE', 'Dubai Islamic Bank'),
    bank('EI_AE', 'Emirates Islamic'),
    bank('HSBC_AE', 'HSBC UAE'),
    bank('SCB_AE', 'Standard Chartered UAE'),
    bank('RAKBANK_AE', 'RAKBANK'),
    bank('CBD_AE', 'Commercial Bank of Dubai'),
  ],
  VN: [
    bank('VCB_VN', 'Vietcombank'),
    bank('CTG_VN', 'VietinBank'),
    bank('BIDV_VN', 'BIDV'),
    bank('VBA_VN', 'Agribank'),
    bank('TCB_VN', 'Techcombank'),
    bank('ACB_VN', 'Asia Commercial Bank (ACB)'),
    bank('MBB_VN', 'MB Bank'),
    bank('STB_VN', 'Sacombank'),
    bank('VPB_VN', 'VPBank'),
    bank('TPB_VN', 'TPBank'),
  ],
  US: [
    bank('BOA_US', 'Bank of America'),
    bank('CHASE_US', 'Chase'),
    bank('WF_US', 'Wells Fargo'),
    bank('CITI_US', 'Citibank'),
    bank('USB_US', 'U.S. Bank'),
    bank('PNC_US', 'PNC Bank'),
    bank('COF_US', 'Capital One'),
    bank('TRUIST_US', 'Truist'),
  ],
  GB: [
    bank('BARC_GB', 'Barclays'),
    bank('HSBC_GB', 'HSBC UK'),
    bank('LLOYDS_GB', 'Lloyds Bank'),
    bank('NATWEST_GB', 'NatWest'),
    bank('SANTANDER_GB', 'Santander UK'),
    bank('HALIFAX_GB', 'Halifax'),
    bank('NATIONWIDE_GB', 'Nationwide'),
    bank('MONZO_GB', 'Monzo'),
  ],
  CA: [
    bank('RBC_CA', 'RBC Royal Bank'),
    bank('TD_CA', 'TD Canada Trust'),
    bank('SCOTIA_CA', 'Scotiabank'),
    bank('BMO_CA', 'BMO Bank of Montreal'),
    bank('CIBC_CA', 'CIBC'),
    bank('NBC_CA', 'National Bank of Canada'),
    bank('DESJARDINS_CA', 'Desjardins'),
    bank('TANGERINE_CA', 'Tangerine'),
  ],
  DE: [
    bank('DB_DE', 'Deutsche Bank'),
    bank('COMMERZ_DE', 'Commerzbank'),
    bank('DZ_DE', 'DZ Bank'),
    bank('SPARKASSE_DE', 'Sparkasse'),
    bank('N26_DE', 'N26'),
    bank('ING_DE', 'ING-DiBa'),
    bank('HV_DE', 'HypoVereinsbank'),
    bank('KFW_DE', 'KfW'),
  ],
  PT: [
    bank('CGD_PT', 'Caixa Geral de Depósitos'),
    bank('MILLENNIUM_PT', 'Millennium BCP'),
    bank('NOVO_PT', 'Novo Banco'),
    bank('SANTANDER_PT', 'Banco Santander Totta'),
    bank('BPI_PT', 'Banco BPI'),
    bank('CA_PT', 'Crédito Agrícola'),
    bank('MONTEPIO_PT', 'Montepio'),
    bank('REVOLUT_PT', 'Revolut Portugal'),
  ],
  JP: [
    bank('MUFG_JP', 'MUFG Bank'),
    bank('SMBC_JP', 'Sumitomo Mitsui Banking Corporation'),
    bank('MIZUHO_JP', 'Mizuho Bank'),
    bank('JPBANK_JP', 'Japan Post Bank'),
    bank('RAKUTEN_JP', 'Rakuten Bank'),
    bank('RESONA_JP', 'Resona Bank'),
    bank('SBI_JP', 'SBI Sumishin Net Bank'),
    bank('SEVEN_JP', 'Seven Bank'),
  ],
  AU: [
    bank('CBA_AU', 'Commonwealth Bank'),
    bank('WESTPAC_AU', 'Westpac'),
    bank('ANZ_AU', 'ANZ'),
    bank('NAB_AU', 'NAB'),
    bank('MACQUARIE_AU', 'Macquarie Bank'),
    bank('BENDIGO_AU', 'Bendigo Bank'),
    bank('SUNCORP_AU', 'Suncorp'),
    bank('ING_AU', 'ING Australia'),
  ],
  TH: [
    bank('BBL_TH', 'Bangkok Bank'),
    bank('KBANK_TH', 'Kasikornbank'),
    bank('SCB_TH', 'Siam Commercial Bank'),
    bank('KTB_TH', 'Krungthai Bank'),
    bank('BAY_TH', 'Bank of Ayudhya (Krungsri)'),
    bank('TTB_TH', 'TMBThanachart'),
    bank('GSB_TH', 'Government Savings Bank'),
    bank('CIMB_TH', 'CIMB Thai'),
  ],
};

/** Fallback catalogue for destination countries without a dedicated list. */
export const INTERNATIONAL_BANKS = [
  bank('HSBC_INTL', 'HSBC International'),
  bank('CITI_INTL', 'Citibank International'),
  bank('SCB_INTL', 'Standard Chartered International'),
  bank('DB_INTL', 'Deutsche Bank International'),
  bank('BNP_INTL', 'BNP Paribas International'),
  bank('ING_INTL', 'ING International'),
];

/** UPI is enabled only for these destination countries. */
export const UPI_COUNTRIES = ['IN', 'AE', 'VN'];

export const UPI_APPS = ['Google Pay', 'PhonePe', 'Paytm', 'BHIM UPI', 'Amazon Pay'];

export const CARD_BRANDS = ['Visa', 'Mastercard', 'American Express', 'Discover', 'JCB', 'RuPay'];

export function getBanksForCountry(countryCode) {
  const code = String(countryCode ?? '').toUpperCase();
  const banks = COUNTRY_BANKS[code];
  if (banks?.length) return { banks, source: 'country' };
  return { banks: INTERNATIONAL_BANKS, source: 'international' };
}

export function isUpiEnabled(countryCode) {
  return UPI_COUNTRIES.includes(String(countryCode ?? '').toUpperCase());
}

export function findBank(countryCode, bankCode) {
  const { banks } = getBanksForCountry(countryCode);
  return banks.find((item) => item.code === bankCode) ?? null;
}
