app_name = "water_supply_om"
app_title = "Water Supply O&M"
app_publisher = "Dux Digitech"
app_description = "Water supply O&M for Prithvipur-II MVS: intake, WTP, flow meters, water distribution and O&M bill"
app_email = "durgesh.joshi@thesvsgroup.org"
app_license = "mit"

# Roles exist before the doctypes and the page that use them are synced; masters are loaded after install
before_install = "water_supply_om.install.before_install"
after_install = "water_supply_om.install.after_install"
