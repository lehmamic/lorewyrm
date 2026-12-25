import {
  PaperFormat,
  PrintCard,
  PrintCardGrid,
  PrintCardSize,
  PrintFrame,
  PrintFrameShape,
  PrintMark,
  PrintMarkFill,
  PrintMarkShape,
  PrintPage,
  PrintPaper,
} from '../../src';
import { Example, ExampleTitle, Row, Section, SectionTitle } from '../showcase.styled';

export function PrintSection() {
  return (
    <Section id="print">
      <SectionTitle>Print</SectionTitle>
      <Example>
        <ExampleTitle>Page and frames</ExampleTitle>
        <PrintPaper format={PaperFormat.A4}>
          <PrintPage label="Printed page" scale={{ text: 0.33, x: 0.49, y: 0.49 }}>
            <PrintFrame x={10} y={10} width={120} height={90} label="Panel">
              Text
            </PrintFrame>
            <PrintFrame x={150} y={10} width={80} height={90} shape={PrintFrameShape.Oval} label="Oval">
              {null}
            </PrintFrame>
            <PrintFrame x={250} y={10} width={80} height={90} shape={PrintFrameShape.Shield} label="Shield">
              {null}
            </PrintFrame>
          </PrintPage>
        </PrintPaper>
      </Example>
      <Example>
        <ExampleTitle>Marks</ExampleTitle>
        <PrintPaper format={PaperFormat.A4}>
          <Row>
            {Object.values(PrintMarkShape).flatMap((shape) =>
              Object.values(PrintMarkFill).map((fill) => (
                <PrintMark key={`${shape}-${fill}`} shape={shape} fill={fill} label={`${shape}, ${fill}`} />
              )),
            )}
          </Row>
        </PrintPaper>
      </Example>
      <Example>
        <ExampleTitle>Cards</ExampleTitle>
        <PrintPaper format={PaperFormat.A4}>
          <PrintCardGrid>
            <PrintCard title="Ember Dart" subtitle="Level 1 Evocation" counter="1/2" footer="Reed Book, p. 12">
              A dart of fire hits a creature you can see.
            </PrintCard>
          </PrintCardGrid>
          <PrintCardGrid size={PrintCardSize.Wide}>
            <PrintCard title="Cave Toad" size={PrintCardSize.Wide} subtitle="Small Beast" footer="Reed Book, p. 80">
              The toad jumps up to 10 feet.
            </PrintCard>
          </PrintCardGrid>
        </PrintPaper>
      </Example>
    </Section>
  );
}
