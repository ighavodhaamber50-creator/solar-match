// Drops empty filters so they are not sent to the API as "?city=&state=".
export const cleanParams = (params) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value != null))
