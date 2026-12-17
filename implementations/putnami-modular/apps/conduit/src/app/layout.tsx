import { HeaderLink, Lang, layout, Outlet, Title } from '@putnami/web';

/** The document: its title, the icons, the fonts and the shared Conduit theme. Each page renders its own shell. */
export default layout().render(function RootLayout() {
  return (
    <>
      <Lang>en</Lang>
      <Title>Conduit</Title>
      <HeaderLink rel='stylesheet' href='https://cdnjs.cloudflare.com/ajax/libs/ionicons/2.0.1/css/ionicons.min.css' />
      <HeaderLink
        rel='stylesheet'
        href='https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,600,700|Lora:400,700'
      />
      <HeaderLink rel='stylesheet' href='/styles.css' />
      <Outlet />
    </>
  );
});
