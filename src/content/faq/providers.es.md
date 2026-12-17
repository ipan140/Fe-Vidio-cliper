---
key: providers
question: ¿Qué proveedores de correo admite el formulario de registro?
order: 2
---

Cualquier proveedor que acepte un formulario HTML simple por POST —
Mailchimp, ConvertKit, Buttondown y la mayoría de los demás funcionan así.
Apunta `site.signup.action` al endpoint de tu proveedor y define los campos
ocultos que necesite; consulta `docs/integrations.md` para los valores
exactos de cada proveedor.
