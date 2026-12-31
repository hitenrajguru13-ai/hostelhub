import React from 'react';
import {useRegion} from '../context/RegionContext';
import {ArrivalWelcomeCard} from './ArrivalWelcomeCard';
export function HostelSettings(){
  const {settings,error,refresh,money}=useRegion();
  return <div className="settings-page">
    <header className="page-heading"><p>ADMINISTRATION</p><h2>Property settings</h2><p>One product, configurable for India and Canada. Property and regional settings apply to this installation’s own database.</p></header>
    {!settings?<section className="glass-card settings-card"><p role="status">{error||'Loading settings…'}</p><button className="btn btn-secondary" onClick={refresh}>Retry</button></section>:<>
      <div className="settings-grid">
        <section className="glass-card settings-card"><h3>Property profile</h3><dl><dt>Property name</dt><dd>{settings.hostelName}</dd><dt>Property type</dt><dd>{settings.propertyLabel}</dd><dt>Market</dt><dd>{settings.country}</dd><dt>Currency</dt><dd>{settings.currency}</dd><dt>Time zone</dt><dd>{settings.timezone}</dd><dt>Local date</dt><dd>{settings.localDate}</dd></dl></section>
        <section className="glass-card settings-card"><h3>Local transportation</h3><dl><dt>District / city</dt><dd>{settings.district}</dd><dt>Local date</dt><dd>{settings.localDate}</dd></dl><p>{settings.previewOnly?'This fictional UI review shows transportation directory layout only. No live tracking or live weather calls are made.':'Configure individual providers under Transportation. TTC surface-vehicle positions are available when the Toronto feed is fresh. For routes, fares, predicted arrivals and unsupported cities, use the operator website. Weather uses the configured property coordinates (or an explicitly labelled local demo city).'}</p></section>
        <section className="glass-card settings-card"><h3>Enabled modules</h3><dl><dt>Front desk & requests</dt><dd>On</dd><dt>Transportation & local guide</dt><dd>On</dd><dt>Food quality</dt><dd>{settings.features?.foodQuality?"On":"Off"}</dd><dt>Facilities & activities</dt><dd>{settings.features?.facilities?"On":"Off"}</dd><dt>Long-term residences</dt><dd>{settings.features?.residence?"On":"Off"}</dd></dl></section>{settings.features?.residence&&<section className="glass-card settings-card"><h3>Membership pricing</h3>{Object.keys(settings.gymRates).length?<dl>{Object.entries(settings.gymRates).map(([plan,price])=><React.Fragment key={plan}><dt>{plan}</dt><dd>{money(price)}</dd></React.Fragment>)}</dl>:<p>Membership plans have not been configured.</p>}</section>}
      </div>
      <ArrivalWelcomeCard settings={settings}/>
      <section className="glass-card settings-card"><h3>{settings.previewOnly?'Fictional UI review':settings.demo?'Local demonstration':'Deployment configuration'}</h3><p>{settings.previewOnly?'All records and prices are fictional. This review uses temporary in-memory data, not MongoDB. Changes reset when the preview server stops.':settings.demo?'All records and prices are illustrative. The local starter uses an isolated temporary database.':'Property type, modules and regional settings are configured in backend/.env before startup.'} Changing property type, currency or time zone on an existing database requires a reviewed migration. No automatic conversion or rewriting of historical data is performed.</p><button className="btn btn-secondary" onClick={refresh}>Refresh settings</button></section>
    </>}
  </div>;
}
