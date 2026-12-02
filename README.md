# LeadHive client landing pages

Mobile-first landing pages for LeadHive NZ / AU trade partners. Each client is a copy of a
master template with only the `CONFIG` block changed; template logic, markup and CSS stay
locked so every site behaves the same (hours-aware status line, Nimbata phone swap, lead form).

```
templates/                      master templates (edit CONFIG only in client copies)
  handyman-master.html          handyman / building maintenance, "planned intent" variant
clients/
  northland-handyman/           Northland Building Maintenance (Brian Redwood), Northland NZ
    northland-handyman-master.html
    README.md                   routes, data sources, pre-launch checks
    screens/                    rendered previews of each page
  manawatu-electrician/         Watchdog Security and Electrical (Duncan Hodges), Palmy to Kāpiti
    manawatu-electrician-master.html
    README.md                   routes, Lovable project, Google Ads build, pre-launch checks
    screens/                    rendered previews of each page
  christchurch-handyman/        South Maintenance (Ian Sands): West Coast / Greymouth page + campaign
    README.md
meta-ads/
  README.md                     Meta ads playbook: what worked, what didn't, rebuild plan
  rebuild-spec.json             exact settings to rebuild the winners in the new ad account
```

Preview any client file directly in a browser; add `?page=<key>` to view a service page.
In Lovable each `CONFIG.services[key].path` becomes its own route.
