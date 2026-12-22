-- ============================================================
-- Migração: textos de privacidade, termos e apoio + contactos e links públicos
-- ============================================================
-- GERADO por scripts/build-legal.mjs a partir de legal/*.md. Não editar à mão.
-- Correr DEPOIS de supabase_migration_app_content.sql. Idempotente:
-- nunca substitui um texto, contacto ou link que o admin já tenha guardado.

BEGIN;

INSERT INTO public.app_content (key, locale, value) VALUES
  ('legal.privacy', 'pt', $legal$Esta política explica que dados a app RideFriend usa, para quê, com quem são partilhados e o que podes fazer. Aplica-se à app RideFriend para Android e iOS e a estas páginas.

## 1. Quem é responsável

A responsável pelos teus dados é a **TIIBS, Lda – Technology Consultants**, com sede em Kinaxixi, Rua Cônego Manuel das Neves, n.º 9, R/C, Luanda, Angola ("nós").

- Assuntos de privacidade: {{privacy_email}}
- Apoio geral: {{support_email}}
- Representante na União Europeia: [EM FALTA: nome e contacto do representante na UE]

## 2. O essencial

- A tua localização só é mostrada a contactos que aceitaste e que também te aceitaram, e podes desligar isso nas Definições.
- Não vendemos os teus dados, não mostramos publicidade de terceiros e não usamos ferramentas de análise publicitária.
- Podes pedir a eliminação da conta em qualquer altura.

## 3. Que dados usamos e para quê

**Conta e perfil.** Quando entras com a Google ou a Apple, recebemos o teu nome, o email, a fotografia de perfil (se existir) e um identificador da conta. Guardamos também o país, se és passageiro ou motorista, a data em que aceitaste os Termos e, se o verificares, o número de telefone. Servem para criar a tua conta e para os teus contactos te reconhecerem. O bairro ou localidade pedido no registo não é guardado nesta versão.

**Localização.** Com a tua autorização, usamos a localização exacta do telemóvel para mostrar motoristas e passageiros da tua rede, a paragem mais próxima, o tempo estimado de chegada e a meteorologia. Quando a partilha está ligada, a app envia a posição, a direcção e a velocidade com intervalos de cerca de 15 segundos. Guardamos apenas a posição mais recente, não um histórico de percursos. A partilha funciona com a app aberta. O telemóvel pode também pedir autorização para usar a localização em segundo plano; podes recusar e continuar a usar a app.

**A tua rede.** Guardamos quem adicionaste, o grupo em que puseste cada pessoa (família, amigos, colegas ou vizinhos), os pedidos aceites e recusados e o teu código de convite. Se adicionares alguém que ainda não usa a app, guardamos o nome e o número que indicares.

**Agenda do telemóvel.** Só é lida se escolheres adicionar contactos a partir da agenda e deres autorização. Os números são enviados para verificar quais já têm conta, e não guardamos a lista. Guardamos apenas o nome e o número das pessoas que escolheres adicionar.

**Boleias e avaliações.** Guardamos quem participou, o estado, a origem, o destino e as horas da boleia, bem como as estrelas e os comentários. Servem para coordenar a boleia, mostrar o histórico e calcular a avaliação média.

**SOS.** Se confirmares um SOS, guardamos a tua localização e a hora e tentamos avisar o teu contacto de emergência com o teu nome e um link para a tua posição. O nome e o número do contacto de emergência ficam guardados no teu telemóvel e só são usados quando envias um SOS.

**Notificações.** Guardamos um identificador do telemóvel para enviar notificações e o conteúdo dos avisos entre contactos, como "estou na paragem". Podes desligar as notificações no telemóvel.

**Só no teu telemóvel.** Os dados da viatura e as preferências de notificações escritos nas Definições ficam guardados no aparelho.

**Dados técnicos.** Os fornecedores que alojam a app e estas páginas recebem dados como o endereço IP e a hora do acesso, necessários para fazer a ligação e proteger o serviço.

## 4. Com que fundamento

- **Contrato:** conta, rede de contactos, boleias e avaliações, para te prestar o serviço que pediste.
- **Consentimento:** localização, agenda e notificações. Podes retirá-lo em qualquer altura nas definições do telemóvel ou da app, sem afectar o que foi feito antes.
- **Protecção de interesses vitais e consentimento:** SOS.
- **Interesse legítimo:** segurança, prevenção de abusos e limites a pedidos indesejados.
- **Obrigação legal:** quando a lei nos exigir guardar ou entregar dados.

## 5. Quem vê os teus dados

**Os teus contactos.** Só depois de os dois se adicionarem é que cada um vê o perfil do outro: nome, fotografia, telefone (se existir) e avaliação. A localização depende da opção em Definições > Privacidade: todos os contactos, só família ou ninguém.

**Fornecedores que nos ajudam a prestar o serviço.** Recebem apenas o necessário para a sua função:

- Supabase: base de dados, autenticação e alojamento dos dados da app
- Google e Apple: início de sessão e entrega de notificações
- Expo: envio de notificações e actualizações da app
- OpenStreetMap (mapa e Nominatim) e, em alguns países, Google Maps: mapas e conversão de coordenadas em moradas
- Open-Meteo: temperatura no local, a partir das coordenadas
- Africa's Talking, Twilio ou Termii, conforme o país: envio de SMS, quando este canal está activo
- GitHub: alojamento destas páginas

**Autoridades.** Só quando a lei o obrigar ou para proteger a vida ou a segurança de alguém.

## 6. Transferências para outros países

Os nossos fornecedores podem guardar ou tratar dados fora do teu país. Quando isso acontece, aplicamos as garantias exigidas pela lei do teu país, como cláusulas contratuais ou autorização da autoridade competente.

## 7. Durante quanto tempo guardamos

- **Conta, perfil e rede:** enquanto tiveres conta.
- **Localização:** cada nova posição substitui a anterior. Quando desligas a partilha, deixas de aparecer na app; a última posição fica guardada até voltares a partilhar ou eliminares a conta.
- **Boleias, avaliações, notificações e SOS:** enquanto tiveres conta. A secção 8 explica o que acontece quando a eliminas.
- **Mensagens de apoio e pedidos sobre dados:** o tempo necessário para responder e comprovar a resposta.

## 8. Eliminar a conta

Na app: **Definições > Eliminar conta**. Sem a app: segue as instruções em [Eliminar conta](../eliminar-conta/) e tratamos do pedido até 30 dias.

Quando a conta é eliminada, apagamos logo o início de sessão, o perfil, a localização, os contactos e pedidos, o código de convite, as notificações, os registos de SOS e as avaliações que deste e recebeste.

O que pode ficar:

- as boleias que fizeste continuam no histórico da outra pessoa como "Utilizador removido", sem o teu nome e com a localização arredondada a cerca de 1 km, até essa pessoa eliminar a conta dela
- o teu número, se alguém o escreveu à mão na sua lista de contactos e nunca ficou ligado à tua conta
- registos técnicos de acesso do fornecedor de alojamento, durante o prazo que ele aplica

## 9. Os teus direitos

Podes pedir para aceder aos teus dados, receber uma cópia, corrigi-los, eliminá-los, limitar ou opor-te ao seu uso, e retirar um consentimento. Escreve para {{privacy_email}} a partir do email da tua conta. Respondemos no prazo definido pela lei do teu país e, em qualquer caso, até 30 dias. Podemos pedir-te que confirmes a tua identidade.

Também podes apresentar queixa à autoridade do teu país:

- **Angola:** Agência de Protecção de Dados (APD), Lei n.º 22/11
- **Brasil:** Agência Nacional de Proteção de Dados (ANPD), Lei n.º 13.709/2018 (LGPD)
- **Cabo Verde:** Comissão Nacional de Protecção de Dados (CNPD), Lei n.º 133/V/2001, com as suas alterações
- **Nigéria:** Nigeria Data Protection Commission (NDPC), Nigeria Data Protection Act 2023
- **Portugal:** Comissão Nacional de Protecção de Dados (CNPD), Regulamento (UE) 2016/679 (RGPD)
- **Moçambique:** autoridades competentes nos termos da lei moçambicana

## 10. Segurança

A ligação à base de dados é cifrada e há regras que impedem um utilizador de ler o perfil ou a localização de quem não é seu contacto. Nenhum sistema é totalmente seguro. Se houver uma violação de dados que te afecte, avisamos-te e avisamos as autoridades nos termos da lei.

## 11. Menores

A RideFriend destina-se a pessoas com 18 anos ou mais. Se souberes que um menor criou conta, escreve-nos para a podermos eliminar.

## 12. Alterações

Se mudarmos esta política, actualizamos a data no topo desta página. Se a mudança for importante, avisamos-te na app antes de se aplicar.$legal$),
  ('legal.privacy', 'en', $legal$This policy explains what data the RideFriend app uses, why, who it is shared with and what you can do about it. It applies to the RideFriend app for Android and iOS and to these pages.

## 1. Who is responsible

The controller of your data is **TIIBS, Lda – Technology Consultants**, based at Kinaxixi, Rua Cônego Manuel das Neves, no. 9, R/C, Luanda, Angola ("we").

- Privacy questions: {{privacy_email}}
- General support: {{support_email}}
- Representative in the European Union: [MISSING: name and contact of the EU representative]

## 2. The essentials

- Your location is only shown to contacts you accepted and who also accepted you, and you can turn this off in Settings.
- We do not sell your data, show third-party advertising or use advertising analytics tools.
- You can ask for your account to be deleted at any time.

## 3. What data we use and why

**Account and profile.** When you sign in with Google or Apple, we receive your name, email, profile photo (if there is one) and an account identifier. We also store your country, whether you are a passenger or a driver, the date you accepted the Terms and, if you verify it, your phone number. We use them to create your account and so that your contacts can recognise you. The area or neighbourhood requested at sign-up is not stored in this version.

**Location.** With your permission, we use your phone's precise location to show drivers and passengers in your network, the nearest stop, estimated arrival times and the weather. While sharing is on, the app sends your position, heading and speed about every 15 seconds. We store only the most recent position, not a history of your journeys. Sharing works while the app is open. Your phone may also ask for permission to use location in the background; you can refuse and keep using the app.

**Your network.** We store who you added, the group you put each person in (family, friends, colleagues or neighbours), accepted and declined requests, and your invite code. If you add someone who does not use the app yet, we store the name and number you enter.

**Phone address book.** It is only read if you choose to add contacts from it and give permission. The numbers are sent to check which ones already have an account, and we do not store the list. We store only the name and number of the people you choose to add.

**Rides and ratings.** We store who took part, the status, origin, destination and times of the ride, as well as stars and comments. We use them to coordinate the ride, show your history and calculate the average rating.

**SOS.** If you confirm an SOS, we store your location and the time, and we try to alert your emergency contact with your name and a link to your position. The emergency contact's name and number are kept on your phone and used only when you send an SOS.

**Notifications.** We store a device identifier to send notifications, and the content of alerts between contacts, such as "I'm at the stop". You can turn notifications off on your phone.

**Only on your phone.** The vehicle details and notification preferences you enter in Settings stay on the device.

**Technical data.** The providers that host the app and these pages receive data such as IP address and time of access, which is needed to connect you and protect the service.

## 4. Legal grounds

- **Contract:** account, contact network, rides and ratings, to provide the service you asked for.
- **Consent:** location, address book and notifications. You can withdraw it at any time in your phone or app settings, without affecting what was done before.
- **Vital interests and consent:** SOS.
- **Legitimate interest:** security, preventing abuse and limiting unwanted requests.
- **Legal obligation:** when the law requires us to keep or hand over data.

## 5. Who sees your data

**Your contacts.** Only after both of you add each other can each see the other's profile: name, photo, phone number (if there is one) and rating. Location depends on the choice in Settings > Privacy: all contacts, family only or nobody.

**Providers that help us run the service.** They receive only what they need for their task:

- Supabase: database, authentication and hosting of app data
- Google and Apple: sign-in and delivery of notifications
- Expo: sending notifications and app updates
- OpenStreetMap (map and Nominatim) and, in some countries, Google Maps: maps and turning coordinates into addresses
- Open-Meteo: local temperature, based on coordinates
- Africa's Talking, Twilio or Termii, depending on the country: sending SMS, when this channel is active
- GitHub: hosting of these pages

**Authorities.** Only when the law requires it, or to protect someone's life or safety.

## 6. Transfers to other countries

Our providers may store or process data outside your country. When that happens, we apply the safeguards required by your country's law, such as contractual clauses or authorisation from the competent authority.

## 7. How long we keep data

- **Account, profile and network:** for as long as you have an account.
- **Location:** each new position replaces the previous one. When you turn sharing off, you stop appearing in the app; the last position stays stored until you share again or delete your account.
- **Rides, ratings, notifications and SOS:** for as long as you have an account. Section 8 explains what happens when you delete it.
- **Support messages and data requests:** for as long as needed to reply and to show that we replied.

## 8. Deleting your account

In the app: **Settings > Delete account** ("Definições > Eliminar conta"). Without the app: follow the steps in [Delete account](../eliminar-conta/) and we handle the request within 30 days.

When the account is deleted, we immediately erase your sign-in, profile, location, contacts and requests, invite code, notifications, SOS records and the ratings you gave and received.

What may remain:

- rides you took stay in the other person's history as "Removed user" ("Utilizador removido"), without your name and with the location rounded to about 1 km, until that person deletes their own account
- your number, if someone typed it by hand into their contact list and it was never linked to your account
- technical access logs held by the hosting provider, for the period it applies

## 9. Your rights

You can ask to access your data, receive a copy, correct it, delete it, restrict or object to its use, and withdraw consent. Write to {{privacy_email}} from your account email. We reply within the time set by your country's law and, in any case, within 30 days. We may ask you to confirm your identity.

You can also complain to the authority in your country:

- **Angola:** Agência de Protecção de Dados (APD), Law no. 22/11
- **Brazil:** Agência Nacional de Proteção de Dados (ANPD), Law no. 13.709/2018 (LGPD)
- **Cape Verde:** Comissão Nacional de Protecção de Dados (CNPD), Law no. 133/V/2001, as amended
- **Nigeria:** Nigeria Data Protection Commission (NDPC), Nigeria Data Protection Act 2023
- **Portugal:** Comissão Nacional de Protecção de Dados (CNPD), Regulation (EU) 2016/679 (GDPR)
- **Mozambique:** the competent authorities under Mozambican law

## 10. Security

The connection to the database is encrypted, and rules prevent a user from reading the profile or location of anyone who is not their contact. No system is completely secure. If a data breach affects you, we will notify you and the authorities as the law requires.

## 11. Children

RideFriend is for people aged 18 or over. If you learn that a minor has created an account, write to us so we can delete it.

## 12. Changes

If we change this policy, we update the date at the top of this page. If the change is important, we tell you in the app before it applies.$legal$),
  ('legal.terms', 'pt', $legal$Estes Termos são o acordo entre ti e a **TIIBS, Lda – Technology Consultants**, com sede em Luanda, Angola, para usares a app RideFriend. Ao criares uma conta, aceitas estes Termos. Se não concordares, não uses a app.

## 1. O que é a RideFriend

A RideFriend ajuda pessoas que já se conhecem a combinar boleias. Mostra quem da tua rede está por perto e permite avisar, pedir e oferecer boleia.

Não somos uma empresa de transportes, nem um serviço de táxi ou TVDE, nem intermediários de pagamento. As boleias são combinadas directamente entre utilizadores, e nós não somos parte nesse acordo.

## 2. Quem pode usar

Tens de ter 18 anos ou mais e dar informação verdadeira. A conta é pessoal: não a partilhes, e avisa-nos se achares que alguém a usou.

## 3. Boleias gratuitas entre conhecidos

As boleias combinadas na app são voluntárias e gratuitas. Não uses a RideFriend para transporte pago nem para procurar clientes. Aceita apenas pessoas em quem confias, e recusa qualquer boleia em que não te sintas seguro.

## 4. Se conduzes

És responsável por ter carta de condução válida, viatura em condições, seguro e documentos exigidos no teu país, e por cumprir as regras de trânsito. Não uses o telemóvel enquanto conduzes e nunca conduzas sob o efeito de álcool ou drogas.

## 5. O que não podes fazer

- fazer-te passar por outra pessoa ou adicionar pessoas para as incomodar
- usar a localização de alguém para o seguir, vigiar ou ameaçar
- assediar, discriminar ou publicar comentários falsos ou ofensivos
- usar o SOS sem necessidade
- tentar aceder a dados de outros, contornar limites ou perturbar o serviço
- usar a app para actividades ilegais

## 6. SOS não substitui os serviços de emergência

**Em perigo, liga primeiro para o número de emergência do teu país.** O SOS tenta avisar o contacto de emergência que escolheste. Não avisa a polícia nem os serviços médicos, e pode falhar por falta de rede, de bateria, de localização ou de SMS.

## 7. Localização, mapas e horários

As posições, distâncias e tempos de chegada são estimativas e podem estar errados ou atrasados. Não os uses como única base para decisões de segurança.

## 8. O que escreves na app

O nome, a fotografia, as avaliações e os comentários são da tua responsabilidade. Autorizas-nos a guardá-los e a mostrá-los apenas para a app funcionar. Podemos remover conteúdo que viole estes Termos.

## 9. Privacidade

A [Política de Privacidade](../privacidade/) explica como tratamos os teus dados.

## 10. Suspender ou terminar

Podes deixar de usar a app e [eliminar a conta](../eliminar-conta/) quando quiseres. Podemos suspender ou encerrar uma conta que viole estes Termos ou ponha outros em risco. Quando for possível e seguro, dizemos-te o motivo e podes contestar escrevendo para {{support_email}}.

## 11. Disponibilidade e custo

A app é gratuita, mas o teu operador pode cobrar dados móveis e SMS. Fazemos o possível para a manter a funcionar, mas pode haver falhas, interrupções e alterações.

## 12. Responsabilidade

Cada utilizador responde pelos seus actos e pelas boleias que dá ou aceita. Na medida permitida pela lei, não respondemos por acidentes, danos, perdas ou conflitos resultantes de boleias entre utilizadores, nem por falhas de serviços de terceiros.

Nada nestes Termos exclui responsabilidade que a lei não permita excluir, incluindo por dolo ou culpa grave, nem retira os direitos que tens como consumidor.

## 13. Propriedade intelectual

A app, o nome RideFriend, o logótipo e o design pertencem à TIIBS, Lda. Podes usar a app para fins pessoais, mas não a podes copiar, modificar nem distribuir sem autorização, excepto quando a lei o permitir.

## 14. Alterações

Podemos actualizar estes Termos. Se a mudança for importante, avisamos-te na app antes de se aplicar. Se não concordares, podes eliminar a conta.

## 15. Lei aplicável

Aplica-se a lei de Angola. Se vives noutro país, manténs a protecção das regras obrigatórias do teu país, incluindo as de defesa do consumidor, e podes recorrer aos tribunais que essa lei te garante.

## 16. Contacto

Dúvidas sobre estes Termos: {{support_email}}$legal$),
  ('legal.terms', 'en', $legal$These Terms are the agreement between you and **TIIBS, Lda – Technology Consultants**, based in Luanda, Angola, for using the RideFriend app. By creating an account, you accept these Terms. If you do not agree, do not use the app.

## 1. What RideFriend is

RideFriend helps people who already know each other arrange rides. It shows who in your network is nearby and lets you alert them, ask for a ride and offer one.

We are not a transport company, a taxi or ride-hailing service, or a payment intermediary. Rides are arranged directly between users, and we are not a party to that agreement.

## 2. Who can use it

You must be 18 or over and give true information. Your account is personal: do not share it, and tell us if you think someone else has used it.

## 3. Free rides between people who know each other

Rides arranged in the app are voluntary and free of charge. Do not use RideFriend for paid transport or to look for customers. Only accept people you trust, and refuse any ride that does not feel safe.

## 4. If you drive

You are responsible for having a valid driving licence, a roadworthy vehicle, and the insurance and documents required in your country, and for following traffic rules. Do not use your phone while driving, and never drive under the influence of alcohol or drugs.

## 5. What you must not do

- impersonate someone or add people in order to bother them
- use someone's location to follow, monitor or threaten them
- harass, discriminate, or post false or offensive comments
- use SOS when it is not needed
- try to access other people's data, get around limits or disrupt the service
- use the app for illegal activity

## 6. SOS does not replace emergency services

**If you are in danger, first call your country's emergency number.** SOS tries to alert the emergency contact you chose. It does not alert the police or medical services, and it can fail because of missing network, battery, location or SMS.

## 7. Location, maps and times

Positions, distances and arrival times are estimates and can be wrong or late. Do not rely on them alone for safety decisions.

## 8. What you write in the app

You are responsible for your name, photo, ratings and comments. You allow us to store and show them only so that the app can work. We can remove content that breaks these Terms.

## 9. Privacy

The [Privacy Policy](../privacidade/?lang=en) explains how we handle your data.

## 10. Suspending or ending

You can stop using the app and [delete your account](../eliminar-conta/) whenever you want. We can suspend or close an account that breaks these Terms or puts others at risk. When possible and safe, we tell you why, and you can object by writing to {{support_email}}.

## 11. Availability and cost

The app is free, but your operator may charge for mobile data and SMS. We do our best to keep it running, but there can be faults, interruptions and changes.

## 12. Liability

Each user is responsible for their own actions and for the rides they give or accept. As far as the law allows, we are not liable for accidents, damage, losses or disputes resulting from rides between users, or for failures of third-party services.

Nothing in these Terms excludes liability that the law does not allow to be excluded, including for wilful misconduct or gross negligence, or takes away your rights as a consumer.

## 13. Intellectual property

The app, the RideFriend name, the logo and the design belong to TIIBS, Lda. You can use the app for personal purposes, but you cannot copy, modify or distribute it without permission, except where the law allows.

## 14. Changes

We can update these Terms. If the change is important, we tell you in the app before it applies. If you do not agree, you can delete your account.

## 15. Governing law

The law of Angola applies. If you live in another country, you keep the protection of your country's mandatory rules, including consumer protection, and you can use the courts that law gives you access to.

## 16. Contact

Questions about these Terms: {{support_email}}$legal$),
  ('legal.support', 'pt', $legal$**Em perigo? Liga já para o número de emergência do teu país.** Esta página não serve para emergências.

## Falar connosco

Escreve para {{support_email}}. Indica o teu país, o modelo do telemóvel, a versão da app (em Definições > Sobre) e o que aconteceu. Não envies palavras-passe nem códigos.

Para pedidos sobre os teus dados, escreve para {{privacy_email}}.

## Como adiciono alguém à minha rede?

Abre **Rede** e partilha o teu código de convite com a pessoa, ou introduz o código que ela te enviou. Só ficam ligados depois de os dois aceitarem.

## Não vejo os meus contactos no mapa

- Confirma que os dois se aceitaram, em **Rede**.
- Confirma que a localização está autorizada para a RideFriend nas definições do telemóvel.
- A outra pessoa tem de ter a app aberta, a partilha ligada e a localização visível para ti.

## Como deixo de partilhar a minha localização?

Em **Definições > Privacidade**, escolhe **Ninguém**. Podes também retirar a autorização de localização nas definições do telemóvel.

## O que faz o SOS?

Tenta avisar o contacto de emergência que escolheste e regista a tua posição. Não avisa a polícia nem os serviços médicos. Escolhe o contacto em **Definições > Contacto de emergência**.

## Não recebo notificações

Confirma que as notificações da RideFriend estão autorizadas nas definições do telemóvel e que tens ligação à internet.

## Alguém está a incomodar-me

Remove a pessoa em **Rede**: deixa de ver o teu perfil e a tua localização. Depois conta-nos o que aconteceu. Se te sentires ameaçado, contacta a polícia.

## Como elimino a conta?

Segue os passos em [Eliminar conta](../eliminar-conta/).

## Documentos

- [Política de Privacidade](../privacidade/)
- [Termos de Utilização](../termos/)$legal$),
  ('legal.support', 'en', $legal$**In danger? Call your country's emergency number now.** This page is not for emergencies.

## Contact us

Write to {{support_email}}. Tell us your country, phone model, app version (in Settings > About, "Definições > Sobre") and what happened. Do not send passwords or codes.

For requests about your data, write to {{privacy_email}}.

## How do I add someone to my network?

Open **Network** ("Rede") and share your invite code with the person, or enter the code they sent you. You are only connected after both of you accept.

## I can't see my contacts on the map

- Check in **Network** that you have both accepted each other.
- Check that RideFriend is allowed to use location in your phone's settings.
- The other person needs to have the app open, sharing turned on and their location visible to you.

## How do I stop sharing my location?

In **Settings > Privacy**, choose **Nobody** ("Ninguém"). You can also remove the location permission in your phone's settings.

## What does SOS do?

It tries to alert the emergency contact you chose and records your position. It does not alert the police or medical services. Choose the contact in **Settings > Emergency contact**.

## I'm not getting notifications

Check that notifications are allowed for RideFriend in your phone's settings and that you are connected to the internet.

## Someone is bothering me

Remove the person in **Network**: they can no longer see your profile or your location. Then tell us what happened. If you feel threatened, contact the police.

## How do I delete my account?

Follow the steps in [Delete account](../eliminar-conta/).

## Documents

- [Privacy Policy](../privacidade/?lang=en)
- [Terms of Use](../termos/?lang=en)$legal$)
ON CONFLICT (key, locale) DO NOTHING;

INSERT INTO public.app_config (key, value) VALUES
  ('support_email',      'support@konvida.net'),
  ('privacy_email',      'support@konvida.net'),
  ('website_url',        'https://webgace.github.io/ridefriend/'),
  ('privacy_url',        'https://webgace.github.io/ridefriend/privacidade/'),
  ('terms_url',          'https://webgace.github.io/ridefriend/termos/'),
  ('support_url',        'https://webgace.github.io/ridefriend/apoio/'),
  ('delete_account_url', 'https://webgace.github.io/ridefriend/eliminar-conta/')
ON CONFLICT (key) DO UPDATE
  SET value = EXCLUDED.value
  WHERE public.app_config.value IS NULL OR btrim(public.app_config.value) = '';

COMMIT;
