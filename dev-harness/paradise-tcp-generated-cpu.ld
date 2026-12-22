ENTRY(entry)
PHDRS { text PT_LOAD FLAGS(5); }
SECTIONS {
 . = 0x80;
 .text : { *(.text.entry) *(.text*) *(.rodata*) } :text
 /DISCARD/ : { *(.ARM.exidx*) *(.ARM.extab*) *(.comment*) *(.note*) }
}
